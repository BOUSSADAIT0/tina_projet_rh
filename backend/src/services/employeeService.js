import { getCollection } from '../db/database.js';
import {
  ETAPE_KEYS,
  createEmptyEtapes,
  indexEtape,
  isEtapeLocked,
} from '../constants/etapes.js';
import {
  chargerCommentaireEtapeFichier,
  sauverCommentaireEtapeFichier,
} from './storageService.js';
import { initTitulaire } from './titulaireService.js';

const COLLECTION = 'employees';

function cleanOr(s, def) {
  if (s == null) return def;
  const x = String(s).trim();
  return x ? x : def;
}

function toClient(doc) {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return rest;
}

function buildSearchBlob(emp) {
  return `${emp.prenom} ${emp.nom} ${emp.poste || ''} ${emp.nationalite || ''}`.toLowerCase();
}

export async function nextId() {
  const col = getCollection(COLLECTION);
  const last = await col.find().sort({ id: -1 }).limit(1).toArray();
  return last.length ? last[0].id + 1 : 1;
}

function matchesParcours(emp, parcours) {
  const titreDone = emp?.etapes?.TITRE_SEJOUR?.done === true;
  if (parcours === 'titulaires') return titreDone;
  if (parcours === 'demarches') return !titreDone;
  return true;
}

export async function listEmployees(query = '', parcours = '') {
  const col = getCollection(COLLECTION);
  const all = await col.find().sort({ nom: 1, prenom: 1 }).toArray();
  const q = String(query || '').trim().toLowerCase();
  const p = String(parcours || '').trim().toLowerCase();

  let filtered = all.filter((e) => matchesParcours(e, p));
  if (q) {
    filtered = filtered.filter((e) => buildSearchBlob(e).includes(q));
  }
  return filtered.map(toClient);
}

export async function getEmployeeById(id) {
  const col = getCollection(COLLECTION);
  const doc = await col.findOne({ id: Number(id) });
  return toClient(doc);
}

export async function createEmployee(data) {
  const col = getCollection(COLLECTION);
  const id = await nextId();
  const now = new Date().toISOString();

  const emp = {
    id,
    nom: cleanOr(data.nom, 'INCONNU'),
    prenom: cleanOr(data.prenom, 'INCONNU'),
    poste: cleanOr(data.poste, '—'),
    nationalite: cleanOr(data.nationalite, '—'),
    dateNaissance: data.dateNaissance || null,
    etapeCourante: 'DOSSIER_OUVERT',
    etapes: createEmptyEtapes(),
    createdAt: now,
    updatedAt: now,
  };

  await col.insertOne(emp);
  return toClient(emp);
}

export async function updateEmployee(id, data) {
  const col = getCollection(COLLECTION);
  const existing = await col.findOne({ id: Number(id) });
  if (!existing) return null;

  const update = {
    nom: data.nom != null ? cleanOr(data.nom, 'INCONNU') : existing.nom,
    prenom: data.prenom != null ? cleanOr(data.prenom, 'INCONNU') : existing.prenom,
    poste: data.poste != null ? cleanOr(data.poste, '—') : existing.poste,
    nationalite: data.nationalite != null ? cleanOr(data.nationalite, '—') : existing.nationalite,
    dateNaissance: data.dateNaissance !== undefined ? data.dateNaissance : existing.dateNaissance,
    updatedAt: new Date().toISOString(),
  };

  await col.updateOne({ id: Number(id) }, { $set: update });
  return getEmployeeById(id);
}

export async function deleteEmployee(id) {
  const col = getCollection(COLLECTION);
  const result = await col.deleteOne({ id: Number(id) });
  return result.deletedCount > 0;
}

export async function setEtapeCourante(id, etapeKey) {
  const col = getCollection(COLLECTION);
  const emp = await col.findOne({ id: Number(id) });
  if (!emp) return { error: 'Employé introuvable', status: 404 };

  const idx = indexEtape(etapeKey);
  if (idx < 0) return { error: 'Étape invalide', status: 400 };
  if (isEtapeLocked(emp.etapes, idx)) {
    return { error: 'Étape bloquée : validez l\'étape précédente', status: 400 };
  }

  await col.updateOne(
    { id: Number(id) },
    { $set: { etapeCourante: etapeKey, updatedAt: new Date().toISOString() } }
  );
  return { data: await getEmployeeById(id) };
}

export async function updateEtape(id, etapeKey, payload) {
  const col = getCollection(COLLECTION);
  const emp = await col.findOne({ id: Number(id) });
  if (!emp) return { error: 'Employé introuvable', status: 404 };
  if (!ETAPE_KEYS.includes(etapeKey)) return { error: 'Étape invalide', status: 400 };

  const etapes = { ...emp.etapes };
  const current = { ...etapes[etapeKey] };

  if (payload.done !== undefined) {
    const idx = indexEtape(etapeKey);
    if (payload.done && idx > 0) {
      const prevKey = ETAPE_KEYS[idx - 1];
      if (!etapes[prevKey]?.done) {
        return { error: 'Validez l\'étape précédente d\'abord', status: 400 };
      }
    }
    current.done = Boolean(payload.done);
    if (payload.done) {
      current.doneAt = payload.doneAt || current.doneAt || new Date().toISOString();
    } else {
      current.doneAt = null;
    }
  }

  if (payload.commentaire !== undefined) {
    current.commentaire = payload.commentaire == null ? '' : String(payload.commentaire);
    sauverCommentaireEtapeFichier(emp, etapeKey, current.commentaire);
  }

  if (payload.lien !== undefined) {
    const lien = payload.lien == null ? '' : String(payload.lien).trim();
    if (lien && !/^https?:\/\//i.test(lien)) {
      return { error: 'Le lien doit commencer par http:// ou https://', status: 400 };
    }
    current.lien = lien;
  }

  etapes[etapeKey] = current;

  await col.updateOne(
    { id: Number(id) },
    { $set: { etapes, updatedAt: new Date().toISOString() } }
  );

  if (etapeKey === 'TITRE_SEJOUR' && current.done && !emp.titulaire) {
    const refreshed = await col.findOne({ id: Number(id) });
    await initTitulaire(toClient(refreshed));
  }

  const updated = await getEmployeeById(id);
  return { data: updated };
}

export async function enrichCommentFromFile(emp) {
  if (!emp?.etapes) return emp;
  const etapes = { ...emp.etapes };
  for (const key of ETAPE_KEYS) {
    const step = etapes[key];
    if (!step?.commentaire) {
      const fromFile = chargerCommentaireEtapeFichier(emp, key);
      if (fromFile) {
        etapes[key] = { ...step, commentaire: fromFile };
      }
    }
  }
  return { ...emp, etapes };
}

export async function upsertEmployeeFromLegacy(empData) {
  const col = getCollection(COLLECTION);
  const existing = await col.findOne({ id: empData.id });
  const now = new Date().toISOString();

  if (existing) {
    await col.updateOne(
      { id: empData.id },
      {
        $set: {
          ...empData,
          updatedAt: now,
        },
      }
    );
    return { action: 'updated', id: empData.id };
  }

  await col.insertOne({
    ...empData,
    createdAt: empData.createdAt || now,
    updatedAt: now,
  });
  return { action: 'created', id: empData.id };
}
