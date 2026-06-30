import { query } from '../db/database.js';
import {
  fetchEmployeeById,
  fetchAllEmployeeRows,
  assembleEmployee,
  persistTitulaire,
} from '../db/employeeRepository.js';
import {
  createDefaultDocuments,
  computeDocumentStatus,
  computePieceIdentiteStatus,
  IDENTITY_DOC_KEYS,
  STATUS,
  labelDocument,
} from '../constants/documents.js';
import {
  copierEtapeVersTitulaire,
  copierDossierCategoryVersTitulaire,
  listerDocumentsTitulaire,
  moveDocumentTitulaireFile,
} from './storageService.js';
import { DOSSIER_CATEGORIES } from '../constants/dossierCategories.js';
import path from 'path';
import { safeFilename } from './storage/objectKeys.js';
import { provisionTitulairePortalAccount, syncTitulaireUserEmail } from './authService.js';

const IDENTITY_CATEGORY_BY_TYPE = {
  TITRE_SEJOUR: 'AUTORISATION_TRAVAIL',
  CNI: 'CNI',
  PASSEPORT: 'PASSEPORT',
};

function buildSearchBlob(emp) {
  return `${emp.prenom} ${emp.nom} ${emp.poste || ''} ${emp.nationalite || ''}`.toLowerCase();
}

function isTitulaireEligible(emp) {
  return emp?.etapes?.TITRE_SEJOUR?.done === true;
}

function emptyPieceIdentite() {
  return {
    numero: '',
    typeLabel: '',
    dateDelivrance: null,
    dateExpiration: null,
  };
}

export function normalizeTitulaireIdentity(titulaire) {
  const typePieceIdentite = IDENTITY_DOC_KEYS.includes(titulaire.typePieceIdentite)
    ? titulaire.typePieceIdentite
    : 'TITRE_SEJOUR';

  let pieceIdentite = titulaire.pieceIdentite;
  if (!pieceIdentite && titulaire.titreSejour) {
    pieceIdentite = {
      numero: titulaire.titreSejour.numero || '',
      typeLabel: titulaire.titreSejour.type || '',
      dateDelivrance: titulaire.titreSejour.dateDelivrance || null,
      dateExpiration: titulaire.titreSejour.dateExpiration || null,
    };
  }
  if (!pieceIdentite) {
    const doc = titulaire.documents?.find((d) => d.key === typePieceIdentite);
    pieceIdentite = {
      numero: doc?.docNumero || '',
      typeLabel: doc?.docType || '',
      dateDelivrance: doc?.dateDelivrance || null,
      dateExpiration: doc?.dateExpiration || null,
    };
  }

  const titreSejour = {
    numero: pieceIdentite.numero || '',
    type: pieceIdentite.typeLabel || '',
    dateDelivrance: pieceIdentite.dateDelivrance || null,
    dateExpiration: pieceIdentite.dateExpiration || null,
  };

  return {
    ...titulaire,
    typePieceIdentite,
    pieceIdentite,
    titreSejour,
  };
}

export function resolvePrimaryIdentity(titulaire) {
  const normalized = normalizeTitulaireIdentity(titulaire);
  const docKey = normalized.typePieceIdentite || 'TITRE_SEJOUR';
  const doc = normalized.documents?.find((d) => d.key === docKey) || null;
  return {
    docKey,
    pieceIdentite: normalized.pieceIdentite,
    document: doc,
  };
}

export function createTitulaireData(typePieceIdentite = 'TITRE_SEJOUR') {
  const type = IDENTITY_DOC_KEYS.includes(typePieceIdentite) ? typePieceIdentite : 'TITRE_SEJOUR';
  const pieceIdentite = emptyPieceIdentite();
  return {
    dateEmbauche: null,
    typeContrat: null,
    photo: null,
    permisRequis: false,
    typePieceIdentite: type,
    pieceIdentite,
    titreSejour: {
      numero: '',
      type: '',
      dateDelivrance: null,
      dateExpiration: null,
    },
    documents: createDefaultDocuments(),
    initializedAt: new Date().toISOString(),
  };
}

async function copyIdentityFile(emp, typePieceIdentite) {
  const docKey = typePieceIdentite || 'TITRE_SEJOUR';

  if (docKey === 'TITRE_SEJOUR') {
    const fromEtape = await copierEtapeVersTitulaire(emp, 'TITRE_SEJOUR', 'TITRE_SEJOUR');
    if (fromEtape) return { docKey, fichier: fromEtape };
    const fromDossier = await copierDossierCategoryVersTitulaire(
      emp, 'AUTORISATION_TRAVAIL', 'TITRE_SEJOUR',
    );
    if (fromDossier) return { docKey, fichier: fromDossier };
    return null;
  }

  const categoryKey = IDENTITY_CATEGORY_BY_TYPE[docKey];
  const fromDossier = await copierDossierCategoryVersTitulaire(emp, categoryKey, docKey);
  if (fromDossier) return { docKey, fichier: fromDossier };
  return null;
}

export async function initTitulaire(emp, { copyFiles = true, typePieceIdentite = 'TITRE_SEJOUR' } = {}) {
  if (!isTitulaireEligible(emp)) return null;
  if (emp.titulaire) return emp.titulaire;

  const titulaire = createTitulaireData(typePieceIdentite);

  if (copyFiles) {
    const copied = await copyIdentityFile(emp, typePieceIdentite);
    if (copied) {
      const doc = titulaire.documents.find((d) => d.key === copied.docKey);
      if (doc) doc.fichier = copied.fichier;
    }
  }

  await persistTitulaire(emp.id, titulaire);
  await query('UPDATE employees SET status = $2, updated_at = NOW() WHERE id = $1', [emp.id, 'ACTIVE']);

  try {
    await provisionTitulairePortalAccount(emp.id);
  } catch (err) {
    console.warn(`Compte portail titulaire non créé pour employé ${emp.id}:`, err.message);
  }

  return titulaire;
}

async function syncDocumentsFromDisk(emp, titulaire) {
  const documents = [];
  for (const doc of titulaire.documents) {
    const fichiers = await listerDocumentsTitulaire(emp, doc.key);
    const fichier = doc.fichier && fichiers.includes(doc.fichier)
      ? doc.fichier
      : (fichiers[fichiers.length - 1] || fichiers[0] || null);
    documents.push({ ...doc, fichier, fichiers });
  }
  return { ...titulaire, documents };
}

function syncIdentityDocDates(titulaire) {
  const { docKey, pieceIdentite } = resolvePrimaryIdentity(titulaire);
  const documents = [...(titulaire.documents || [])];
  const idx = documents.findIndex((d) => d.key === docKey);
  if (idx >= 0) {
    documents[idx] = {
      ...documents[idx],
      dateDelivrance: pieceIdentite.dateDelivrance || documents[idx].dateDelivrance,
      dateExpiration: pieceIdentite.dateExpiration || documents[idx].dateExpiration,
      docNumero: pieceIdentite.numero || documents[idx].docNumero,
      docType: pieceIdentite.typeLabel || documents[idx].docType,
    };
  }
  return { ...titulaire, documents };
}

async function enrichDocuments(emp, titulaire) {
  let synced = normalizeTitulaireIdentity(await syncDocumentsFromDisk(emp, titulaire));
  synced = syncIdentityDocDates(synced);

  const documents = synced.documents.map((doc) => {
    const computed = computeDocumentStatus(doc, {
      permisRequis: synced.permisRequis,
      nationalite: emp.nationalite,
    });
    return {
      ...doc,
      label: labelDocument(doc.key, doc.label),
      status: computed.status,
      daysRemaining: computed.daysRemaining,
      ignored: computed.ignored,
    };
  });

  const identityStatus = computePieceIdentiteStatus(synced.pieceIdentite);
  const primaryDocKey = synced.typePieceIdentite;

  let expires = 0;
  let aRenouveler = 0;
  let manquants = 0;

  for (const doc of documents) {
    if (doc.ignored) continue;
    if (IDENTITY_DOC_KEYS.includes(doc.key) && doc.key !== primaryDocKey) continue;
    if (doc.status === STATUS.EXPIRE) expires += 1;
    else if (doc.status === STATUS.A_RENOUVELER) aRenouveler += 1;
    else if (doc.status === STATUS.MANQUANT) manquants += 1;
  }

  let alertLevel = STATUS.VALIDE;
  if (identityStatus.status === STATUS.EXPIRE || expires > 0) alertLevel = STATUS.EXPIRE;
  else if (identityStatus.status === STATUS.A_RENOUVELER || aRenouveler > 0) {
    alertLevel = STATUS.A_RENOUVELER;
  } else if (identityStatus.status === STATUS.MANQUANT || manquants > 0) {
    alertLevel = STATUS.MANQUANT;
  }

  return {
    ...synced,
    documents,
    _titreStatus: identityStatus,
    _identityStatus: identityStatus,
    _alertes: { expires, aRenouveler, manquants },
    _alertLevel: alertLevel,
  };
}

export async function enrichTitulaireEmployee(emp) {
  if (!emp?.titulaire) return emp;
  return {
    ...emp,
    titulaire: await enrichDocuments(emp, emp.titulaire),
  };
}

async function ensureTitulaire(emp) {
  if (!isTitulaireEligible(emp)) return null;
  if (!emp.titulaire) {
    await initTitulaire(emp);
    return fetchEmployeeById(emp.id);
  }
  return emp;
}

function matchesFiltre(titulaire, filtre) {
  const identity = titulaire._identityStatus || titulaire._titreStatus;
  switch (filtre) {
    case 'titre_expire':
      return identity?.status === STATUS.EXPIRE;
    case 'titre_bientot':
      return identity?.status === STATUS.A_RENOUVELER;
    case 'docs_manquants':
      return titulaire._alertes?.manquants > 0;
    case 'docs_expires':
      return titulaire._alertes?.expires > 0;
    case 'assurance_btp_manquante':
      return titulaire.documents?.some(
        (d) => d.key === 'ASSURANCE_BTP' && d.status === STATUS.MANQUANT,
      );
    case 'carte_vitale_manquante':
      return titulaire.documents?.some(
        (d) => d.key === 'CARTE_VITALE' && d.status === STATUS.MANQUANT,
      );
    default:
      return true;
  }
}

function applyPieceIdentiteUpdate(titulaire, pieceData, typePieceIdentite) {
  const next = normalizeTitulaireIdentity(titulaire);
  if (typePieceIdentite && IDENTITY_DOC_KEYS.includes(typePieceIdentite)) {
    next.typePieceIdentite = typePieceIdentite;
  }

  if (pieceData) {
    next.pieceIdentite = {
      ...next.pieceIdentite,
      ...pieceData,
      typeLabel: pieceData.typeLabel ?? pieceData.type ?? next.pieceIdentite.typeLabel,
    };
    next.titreSejour = {
      numero: next.pieceIdentite.numero || '',
      type: next.pieceIdentite.typeLabel || '',
      dateDelivrance: next.pieceIdentite.dateDelivrance || null,
      dateExpiration: next.pieceIdentite.dateExpiration || null,
    };
  }

  const docKey = next.typePieceIdentite;
  const identityDoc = next.documents.find((d) => d.key === docKey);
  if (identityDoc && pieceData) {
    if (pieceData.dateExpiration !== undefined) identityDoc.dateExpiration = pieceData.dateExpiration;
    if (pieceData.dateDelivrance !== undefined) identityDoc.dateDelivrance = pieceData.dateDelivrance;
    if (pieceData.numero !== undefined) identityDoc.docNumero = pieceData.numero;
    if (pieceData.typeLabel !== undefined || pieceData.type !== undefined) {
      identityDoc.docType = pieceData.typeLabel ?? pieceData.type ?? '';
    }
  }

  return next;
}

export async function listTitulaires(q = '', filtre = '') {
  const rows = await fetchAllEmployeeRows();
  const queryStr = String(q || '').trim().toLowerCase();
  const results = [];

  for (const row of rows) {
    let emp = await assembleEmployee(row);
    if (!isTitulaireEligible(emp)) continue;

    emp = await ensureTitulaire(emp);
    if (!emp?.titulaire) continue;

    emp = await enrichTitulaireEmployee(emp);

    if (queryStr && !buildSearchBlob(emp).includes(queryStr)) continue;
    if (filtre && !matchesFiltre(emp.titulaire, filtre)) continue;

    results.push(emp);
  }

  return results;
}

export async function getTitulaireById(id) {
  let emp = await fetchEmployeeById(id);
  if (!emp) return null;
  if (!isTitulaireEligible(emp)) return null;

  emp = await ensureTitulaire(emp);
  return await enrichTitulaireEmployee(emp);
}

export async function updateTitulaire(id, data) {
  let emp = await fetchEmployeeById(id);
  if (!emp) return { error: 'Employé introuvable', status: 404 };
  if (!isTitulaireEligible(emp)) return { error: 'Salarié non éligible au module titulaire', status: 400 };

  emp = await ensureTitulaire(emp);
  let titulaire = normalizeTitulaireIdentity({ ...emp.titulaire });

  if (data.dateEmbauche !== undefined) titulaire.dateEmbauche = data.dateEmbauche || null;
  if (data.typeContrat !== undefined) titulaire.typeContrat = data.typeContrat || null;
  if (data.permisRequis !== undefined) titulaire.permisRequis = Boolean(data.permisRequis);
  if (data.photo !== undefined) titulaire.photo = data.photo;

  if (
    data.prenom !== undefined || data.nom !== undefined || data.nationalite !== undefined
    || data.poste !== undefined || data.departmentId !== undefined || data.hireDate !== undefined
    || data.terminationDate !== undefined || data.dossierStatus !== undefined
    || data.email !== undefined || data.telephone !== undefined
  ) {
    await query(
      `UPDATE employees SET
        prenom = COALESCE($2, prenom),
        nom = COALESCE($3, nom),
        nationalite = COALESCE($4, nationalite),
        poste = COALESCE($5, poste),
        department_id = COALESCE($6, department_id),
        hire_date = COALESCE($7, hire_date),
        termination_date = COALESCE($8, termination_date),
        dossier_status = COALESCE($9, dossier_status),
        email = COALESCE($10, email),
        telephone = COALESCE($11, telephone),
        updated_at = NOW()
       WHERE id = $1`,
      [
        Number(id),
        data.prenom !== undefined ? data.prenom : null,
        data.nom !== undefined ? data.nom : null,
        data.nationalite !== undefined ? data.nationalite : null,
        data.poste !== undefined ? data.poste : null,
        data.departmentId !== undefined ? data.departmentId : null,
        data.hireDate !== undefined ? data.hireDate : null,
        data.terminationDate !== undefined ? data.terminationDate : null,
        data.dossierStatus !== undefined ? data.dossierStatus : null,
        data.email !== undefined ? data.email : null,
        data.telephone !== undefined ? data.telephone : null,
      ],
    );
  }

  const pieceData = data.pieceIdentite || data.titreSejour;
  if (pieceData || data.typePieceIdentite) {
    titulaire = applyPieceIdentiteUpdate(titulaire, pieceData, data.typePieceIdentite);
  }

  await persistTitulaire(Number(id), titulaire);
  await query('UPDATE employees SET updated_at = NOW() WHERE id = $1', [Number(id)]);

  return { data: await getTitulaireById(id) };
}

export async function updateDocument(id, docKey, payload) {
  let emp = await fetchEmployeeById(id);
  if (!emp) return { error: 'Employé introuvable', status: 404 };

  emp = await ensureTitulaire(emp);
  if (!emp?.titulaire) return { error: 'Titulaire introuvable', status: 404 };

  let titulaire = normalizeTitulaireIdentity({ ...emp.titulaire });
  const documents = [...titulaire.documents];
  const idx = documents.findIndex((d) => d.key === docKey);
  if (idx < 0) return { error: 'Document introuvable', status: 404 };

  const doc = { ...documents[idx] };
  if (payload.dateDelivrance !== undefined) doc.dateDelivrance = payload.dateDelivrance || null;
  if (payload.dateExpiration !== undefined) doc.dateExpiration = payload.dateExpiration || null;
  if (payload.fichier !== undefined) doc.fichier = payload.fichier;
  if (payload.label !== undefined) doc.label = payload.label;
  documents[idx] = doc;
  titulaire.documents = documents;

  if (IDENTITY_DOC_KEYS.includes(docKey) && docKey === titulaire.typePieceIdentite) {
    titulaire = applyPieceIdentiteUpdate(titulaire, {
      dateDelivrance: doc.dateDelivrance,
      dateExpiration: doc.dateExpiration,
    });
  }

  await persistTitulaire(Number(id), titulaire);
  await query('UPDATE employees SET updated_at = NOW() WHERE id = $1', [Number(id)]);

  return { data: await getTitulaireById(id) };
}

export async function applyDocumentExtraction(id, docKey, extraction, { overwrite = true } = {}) {
  let emp = await fetchEmployeeById(id);
  if (!emp) return { error: 'Employé introuvable', status: 404 };

  emp = await ensureTitulaire(emp);
  if (!emp?.titulaire) return { error: 'Titulaire introuvable', status: 404 };

  let titulaire = normalizeTitulaireIdentity({ ...emp.titulaire });
  const documents = [...titulaire.documents];
  const idx = documents.findIndex((d) => d.key === docKey);
  if (idx < 0) return { error: 'Document introuvable', status: 404 };

  const doc = { ...documents[idx] };
  const updates = {};

  if (extraction.dateDelivrance && (overwrite || !doc.dateDelivrance)) {
    doc.dateDelivrance = extraction.dateDelivrance;
    updates.dateDelivrance = extraction.dateDelivrance;
  }
  if (extraction.dateExpiration && (overwrite || !doc.dateExpiration)) {
    doc.dateExpiration = extraction.dateExpiration;
    updates.dateExpiration = extraction.dateExpiration;
  }

  documents[idx] = doc;
  titulaire.documents = documents;

  if (IDENTITY_DOC_KEYS.includes(docKey) && docKey === titulaire.typePieceIdentite) {
    titulaire = applyPieceIdentiteUpdate(titulaire, updates);
  }

  await persistTitulaire(Number(id), titulaire);
  await query('UPDATE employees SET updated_at = NOW() WHERE id = $1', [Number(id)]);

  return {
    data: await getTitulaireById(id),
    applied: updates,
  };
}

export async function addCustomDocument(id, label) {
  let emp = await fetchEmployeeById(id);
  if (!emp) return { error: 'Employé introuvable', status: 404 };

  emp = await ensureTitulaire(emp);
  const key = `custom_${Date.now()}`;
  const titulaire = { ...emp.titulaire };
  titulaire.documents = [
    ...titulaire.documents,
    { key, label: String(label).trim() || 'Document', dateDelivrance: null, dateExpiration: null, fichier: null },
  ];

  await persistTitulaire(Number(id), titulaire);
  await query('UPDATE employees SET updated_at = NOW() WHERE id = $1', [Number(id)]);

  return { data: await getTitulaireById(id) };
}

export async function removeCustomDocument(id, docKey) {
  if (!docKey.startsWith('custom_')) {
    return { error: 'Seuls les documents personnalisés peuvent être supprimés', status: 400 };
  }

  let emp = await fetchEmployeeById(id);
  if (!emp) return { error: 'Employé introuvable', status: 404 };

  emp = await ensureTitulaire(emp);
  const titulaire = { ...emp.titulaire };
  titulaire.documents = titulaire.documents.filter((d) => d.key !== docKey);

  await query('DELETE FROM titulaire_documents WHERE employee_id = $1 AND doc_key = $2', [Number(id), docKey]);
  await persistTitulaire(Number(id), titulaire);
  await query('UPDATE employees SET updated_at = NOW() WHERE id = $1', [Number(id)]);

  return { data: await getTitulaireById(id) };
}

export function getDossierCategoryForDocKey(docKey) {
  return DOSSIER_CATEGORIES.find((c) => c.mapsToDocKey === docKey)?.key || null;
}

function uniqueDestFilename(existingNames, filename) {
  const safe = safeFilename(filename);
  if (!existingNames.includes(safe)) return safe;
  const ext = path.extname(safe);
  const base = path.basename(safe, ext);
  let n = 2;
  while (existingNames.includes(`${base}_${n}${ext}`)) n += 1;
  return `${base}_${n}${ext}`;
}

export async function moveTitulaireDocument(id, { fromDocKey, toDocKey, filename }) {
  let emp = await fetchEmployeeById(id);
  if (!emp) return { error: 'Employé introuvable', status: 404 };

  emp = await ensureTitulaire(emp);
  if (!emp?.titulaire) return { error: 'Titulaire introuvable', status: 404 };

  if (!fromDocKey || !toDocKey || !filename) {
    return { error: 'Paramètres de déplacement invalides', status: 400 };
  }
  if (fromDocKey === toDocKey) {
    return { error: 'La carte source et la destination doivent être différentes', status: 400 };
  }

  const titulaire = normalizeTitulaireIdentity({ ...emp.titulaire });
  const fromIdx = titulaire.documents.findIndex((d) => d.key === fromDocKey);
  const toIdx = titulaire.documents.findIndex((d) => d.key === toDocKey);
  if (fromIdx < 0 || toIdx < 0) {
    return { error: 'Type de document introuvable', status: 404 };
  }

  const sourceFiles = await listerDocumentsTitulaire(emp, fromDocKey);
  if (!sourceFiles.includes(filename)) {
    return { error: 'Fichier introuvable dans la carte source', status: 404 };
  }

  const destFiles = await listerDocumentsTitulaire(emp, toDocKey);
  const destName = uniqueDestFilename(destFiles, filename);

  const { filename: movedName } = await moveDocumentTitulaireFile(
    emp, fromDocKey, toDocKey, filename, destName,
  );

  const remainingSource = await listerDocumentsTitulaire(emp, fromDocKey);
  const fromDoc = { ...titulaire.documents[fromIdx] };
  if (fromDoc.fichier === filename) {
    fromDoc.fichier = remainingSource[remainingSource.length - 1] || remainingSource[0] || null;
  }
  titulaire.documents[fromIdx] = fromDoc;

  const toDoc = { ...titulaire.documents[toIdx], fichier: movedName };
  titulaire.documents[toIdx] = toDoc;

  await persistTitulaire(Number(id), titulaire);
  await query('UPDATE employees SET updated_at = NOW() WHERE id = $1', [Number(id)]);

  return {
    data: await getTitulaireById(id),
    movedFilename: movedName,
    fromDocKey,
    toDocKey,
    sourceFilename: filename,
  };
}

export async function setDocumentFile(id, docKey, filename) {
  return updateDocument(id, docKey, { fichier: filename });
}

export async function setPhoto(id, filename) {
  return updateTitulaire(id, { photo: filename });
}

export async function updateSelfServiceProfile(employeeId, { email, telephone }) {
  let emp = await fetchEmployeeById(employeeId);
  if (!emp) return { error: 'Employé introuvable', status: 404 };
  if (!isTitulaireEligible(emp)) {
    return { error: 'Salarié non éligible au module titulaire', status: 400 };
  }

  emp = await ensureTitulaire(emp);

  await query(
    `UPDATE employees SET email = $2, telephone = $3, updated_at = NOW() WHERE id = $1`,
    [Number(employeeId), String(email).trim(), String(telephone).trim()],
  );
  await syncTitulaireUserEmail(employeeId, email);

  return { data: await getTitulaireById(employeeId) };
}

export async function computeStats() {
  const titulaires = await listTitulaires();

  const stats = {
    titresExpires: 0,
    titresBientot: 0,
    documentsManquants: 0,
    documentsExpires: 0,
    assuranceBtpManquante: 0,
    carteVitaleManquante: 0,
  };

  for (const emp of titulaires) {
    const t = emp.titulaire;
    const identity = t._identityStatus || t._titreStatus;
    if (identity?.status === STATUS.EXPIRE) stats.titresExpires += 1;
    if (identity?.status === STATUS.A_RENOUVELER) stats.titresBientot += 1;
    stats.documentsManquants += t._alertes?.manquants || 0;
    stats.documentsExpires += t._alertes?.expires || 0;

    if (t.documents?.some((d) => d.key === 'ASSURANCE_BTP' && d.status === STATUS.MANQUANT)) {
      stats.assuranceBtpManquante += 1;
    }
    if (t.documents?.some((d) => d.key === 'CARTE_VITALE' && d.status === STATUS.MANQUANT)) {
      stats.carteVitaleManquante += 1;
    }
  }

  return stats;
}
