import { getCollection } from '../db/database.js';
import {
  createDefaultDocuments,
  computeDocumentStatus,
  computeTitreSejourStatus,
  STATUS,
  labelDocument,
} from '../constants/documents.js';
import {
  copierEtapeVersTitulaire,
  listerDocumentsTitulaire,
} from './storageService.js';

const COLLECTION = 'employees';

function toClient(doc) {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return rest;
}

function buildSearchBlob(emp) {
  return `${emp.prenom} ${emp.nom} ${emp.poste || ''} ${emp.nationalite || ''}`.toLowerCase();
}

function isTitulaireEligible(emp) {
  return emp?.etapes?.TITRE_SEJOUR?.done === true;
}

export function createTitulaireData() {
  return {
    dateEmbauche: null,
    typeContrat: null,
    photo: null,
    permisRequis: false,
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

export async function initTitulaire(emp, { copyFiles = true } = {}) {
  if (!isTitulaireEligible(emp)) return null;
  if (emp.titulaire) return emp.titulaire;

  const titulaire = createTitulaireData();

  if (copyFiles) {
    const fichier = copierEtapeVersTitulaire(emp, 'TITRE_SEJOUR', 'TITRE_SEJOUR');
    if (fichier) {
      const doc = titulaire.documents.find((d) => d.key === 'TITRE_SEJOUR');
      if (doc) doc.fichier = fichier;
    }
  }

  const col = getCollection(COLLECTION);
  await col.updateOne(
    { id: emp.id },
    { $set: { titulaire, updatedAt: new Date().toISOString() } },
  );

  return titulaire;
}

function syncDocumentsFromDisk(emp, titulaire) {
  const documents = titulaire.documents.map((doc) => {
    const files = listerDocumentsTitulaire(emp, doc.key);
    const fichier = doc.fichier && files.includes(doc.fichier)
      ? doc.fichier
      : (files[0] || null);
    return { ...doc, fichier };
  });
  return { ...titulaire, documents };
}

function enrichDocuments(emp, titulaire) {
  const synced = syncDocumentsFromDisk(emp, titulaire);
  const documents = synced.documents.map((doc) => {
    const computed = computeDocumentStatus(doc, { permisRequis: synced.permisRequis });
    return {
      ...doc,
      label: labelDocument(doc.key, doc.label),
      status: computed.status,
      daysRemaining: computed.daysRemaining,
      ignored: computed.ignored,
    };
  });

  const titreStatus = computeTitreSejourStatus(synced.titreSejour);

  let expires = 0;
  let aRenouveler = 0;
  let manquants = 0;

  for (const doc of documents) {
    if (doc.ignored) continue;
    if (doc.status === STATUS.EXPIRE) expires += 1;
    else if (doc.status === STATUS.A_RENOUVELER) aRenouveler += 1;
    else if (doc.status === STATUS.MANQUANT) manquants += 1;
  }

  let alertLevel = STATUS.VALIDE;
  if (titreStatus.status === STATUS.EXPIRE || expires > 0) alertLevel = STATUS.EXPIRE;
  else if (titreStatus.status === STATUS.A_RENOUVELER || aRenouveler > 0) alertLevel = STATUS.A_RENOUVELER;
  else if (titreStatus.status === STATUS.MANQUANT || manquants > 0) alertLevel = STATUS.MANQUANT;

  return {
    ...synced,
    documents,
    _titreStatus: titreStatus,
    _alertes: { expires, aRenouveler, manquants },
    _alertLevel: alertLevel,
  };
}

export function enrichTitulaireEmployee(emp) {
  if (!emp?.titulaire) return emp;
  return {
    ...emp,
    titulaire: enrichDocuments(emp, emp.titulaire),
  };
}

async function ensureTitulaire(emp) {
  if (!isTitulaireEligible(emp)) return null;
  if (!emp.titulaire) {
    await initTitulaire(emp);
    const refreshed = await getCollection(COLLECTION).findOne({ id: emp.id });
    return toClient(refreshed);
  }
  return emp;
}

export async function listTitulaires(query = '', filtre = '') {
  const col = getCollection(COLLECTION);
  const all = await col.find().sort({ nom: 1, prenom: 1 }).toArray();

  const q = String(query || '').trim().toLowerCase();
  let results = [];

  for (const raw of all) {
    if (!isTitulaireEligible(raw)) continue;

    let emp = toClient(raw);
    emp = await ensureTitulaire(emp);
    if (!emp?.titulaire) continue;

    emp = enrichTitulaireEmployee(emp);

    if (q && !buildSearchBlob(emp).includes(q)) continue;

    if (filtre) {
      const t = emp.titulaire;
      const match = matchesFiltre(t, filtre);
      if (!match) continue;
    }

    results.push(emp);
  }

  return results;
}

function matchesFiltre(titulaire, filtre) {
  const titre = titulaire._titreStatus;
  switch (filtre) {
    case 'titre_expire':
      return titre?.status === STATUS.EXPIRE;
    case 'titre_bientot':
      return titre?.status === STATUS.A_RENOUVELER;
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

export async function getTitulaireById(id) {
  const col = getCollection(COLLECTION);
  const raw = await col.findOne({ id: Number(id) });
  if (!raw) return null;

  let emp = toClient(raw);
  if (!isTitulaireEligible(emp)) return null;

  emp = await ensureTitulaire(emp);
  return enrichTitulaireEmployee(emp);
}

export async function updateTitulaire(id, data) {
  const col = getCollection(COLLECTION);
  const raw = await col.findOne({ id: Number(id) });
  if (!raw) return { error: 'Employé introuvable', status: 404 };
  if (!isTitulaireEligible(raw)) return { error: 'Salarié non éligible au module titulaire', status: 400 };

  let emp = toClient(raw);
  emp = await ensureTitulaire(emp);

  const titulaire = { ...emp.titulaire };

  if (data.dateEmbauche !== undefined) titulaire.dateEmbauche = data.dateEmbauche || null;
  if (data.typeContrat !== undefined) titulaire.typeContrat = data.typeContrat || null;
  if (data.permisRequis !== undefined) titulaire.permisRequis = Boolean(data.permisRequis);
  if (data.photo !== undefined) titulaire.photo = data.photo;

  if (data.prenom !== undefined || data.nom !== undefined || data.nationalite !== undefined || data.poste !== undefined) {
    const profileUpdate = {};
    if (data.prenom !== undefined) profileUpdate.prenom = data.prenom;
    if (data.nom !== undefined) profileUpdate.nom = data.nom;
    if (data.nationalite !== undefined) profileUpdate.nationalite = data.nationalite;
    if (data.poste !== undefined) profileUpdate.poste = data.poste;
    await col.updateOne(
      { id: Number(id) },
      { $set: { ...profileUpdate, updatedAt: new Date().toISOString() } },
    );
  }

  if (data.titreSejour) {
    titulaire.titreSejour = {
      ...titulaire.titreSejour,
      ...data.titreSejour,
    };
    const titreDoc = titulaire.documents.find((d) => d.key === 'TITRE_SEJOUR');
    if (titreDoc) {
      if (data.titreSejour.dateExpiration !== undefined) {
        titreDoc.dateExpiration = data.titreSejour.dateExpiration;
      }
      if (data.titreSejour.dateDelivrance !== undefined) {
        titreDoc.dateDelivrance = data.titreSejour.dateDelivrance;
      }
    }
  }

  await col.updateOne(
    { id: Number(id) },
    { $set: { titulaire, updatedAt: new Date().toISOString() } },
  );

  return { data: await getTitulaireById(id) };
}

export async function updateDocument(id, docKey, payload) {
  const col = getCollection(COLLECTION);
  const raw = await col.findOne({ id: Number(id) });
  if (!raw) return { error: 'Employé introuvable', status: 404 };

  let emp = toClient(raw);
  emp = await ensureTitulaire(emp);
  if (!emp?.titulaire) return { error: 'Titulaire introuvable', status: 404 };

  const titulaire = { ...emp.titulaire };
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

  if (docKey === 'TITRE_SEJOUR') {
    titulaire.titreSejour = {
      ...titulaire.titreSejour,
      ...(payload.dateDelivrance !== undefined ? { dateDelivrance: payload.dateDelivrance || null } : {}),
      ...(payload.dateExpiration !== undefined ? { dateExpiration: payload.dateExpiration || null } : {}),
    };
  }

  await col.updateOne(
    { id: Number(id) },
    { $set: { titulaire, updatedAt: new Date().toISOString() } },
  );

  return { data: await getTitulaireById(id) };
}

export async function applyDocumentExtraction(id, docKey, extraction, { overwrite = true } = {}) {
  const col = getCollection(COLLECTION);
  const raw = await col.findOne({ id: Number(id) });
  if (!raw) return { error: 'Employé introuvable', status: 404 };

  let emp = toClient(raw);
  emp = await ensureTitulaire(emp);
  if (!emp?.titulaire) return { error: 'Titulaire introuvable', status: 404 };

  const titulaire = { ...emp.titulaire };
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

  if (docKey === 'TITRE_SEJOUR') {
    titulaire.titreSejour = { ...titulaire.titreSejour };
    if (updates.dateDelivrance) titulaire.titreSejour.dateDelivrance = updates.dateDelivrance;
    if (updates.dateExpiration) titulaire.titreSejour.dateExpiration = updates.dateExpiration;
  }

  await col.updateOne(
    { id: Number(id) },
    { $set: { titulaire, updatedAt: new Date().toISOString() } },
  );

  return {
    data: await getTitulaireById(id),
    applied: updates,
  };
}

export async function addCustomDocument(id, label) {
  const col = getCollection(COLLECTION);
  const raw = await col.findOne({ id: Number(id) });
  if (!raw) return { error: 'Employé introuvable', status: 404 };

  let emp = toClient(raw);
  emp = await ensureTitulaire(emp);

  const key = `custom_${Date.now()}`;
  const titulaire = { ...emp.titulaire };
  titulaire.documents = [
    ...titulaire.documents,
    { key, label: String(label).trim() || 'Document', dateDelivrance: null, dateExpiration: null, fichier: null },
  ];

  await col.updateOne(
    { id: Number(id) },
    { $set: { titulaire, updatedAt: new Date().toISOString() } },
  );

  return { data: await getTitulaireById(id) };
}

export async function removeCustomDocument(id, docKey) {
  if (!docKey.startsWith('custom_')) {
    return { error: 'Seuls les documents personnalisés peuvent être supprimés', status: 400 };
  }

  const col = getCollection(COLLECTION);
  const raw = await col.findOne({ id: Number(id) });
  if (!raw) return { error: 'Employé introuvable', status: 404 };

  let emp = toClient(raw);
  emp = await ensureTitulaire(emp);

  const titulaire = { ...emp.titulaire };
  titulaire.documents = titulaire.documents.filter((d) => d.key !== docKey);

  await col.updateOne(
    { id: Number(id) },
    { $set: { titulaire, updatedAt: new Date().toISOString() } },
  );

  return { data: await getTitulaireById(id) };
}

export async function setDocumentFile(id, docKey, filename) {
  return updateDocument(id, docKey, { fichier: filename });
}

export async function setPhoto(id, filename) {
  return updateTitulaire(id, { photo: filename });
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
    if (t._titreStatus?.status === STATUS.EXPIRE) stats.titresExpires += 1;
    if (t._titreStatus?.status === STATUS.A_RENOUVELER) stats.titresBientot += 1;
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
