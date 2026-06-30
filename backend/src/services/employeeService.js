import { query, withTransaction } from '../db/database.js';
import {
  fetchEmployeeById,
  fetchAllEmployeeRows,
  assembleEmployee,
  insertEmptyWorkflowSteps,
  upsertEmployeeFull,
  resolveJobId,
} from '../db/employeeRepository.js';
import {
  ETAPE_KEYS,
  indexEtape,
  isEtapeLocked,
} from '../constants/etapes.js';
import { isDeadlineStep } from '../constants/relanceDeadline.js';
import {
  chargerCommentaireEtapeFichier,
  sauverCommentaireEtapeFichier,
} from './storageService.js';
import { initTitulaire } from './titulaireService.js';

function computeParcoursFromEmployee(emp) {
  const titreDone = emp?.etapes?.TITRE_SEJOUR?.done === true;
  return titreDone ? 'titulaire' : 'demarche';
}

function cleanOr(s, def) {
  if (s == null) return def;
  const x = String(s).trim();
  return x ? x : def;
}

function cleanEmail(s) {
  if (s == null) return null;
  const x = String(s).trim();
  return x || null;
}

function cleanTelephone(s) {
  if (s == null) return null;
  const x = String(s).trim();
  return x || null;
}

function buildSearchBlob(emp) {
  return `${emp.prenom} ${emp.nom} ${emp.poste || ''} ${emp.nationalite || ''}`.toLowerCase();
}

function matchesParcours(emp, parcours) {
  const titreDone = emp?.etapes?.TITRE_SEJOUR?.done === true;
  if (parcours === 'titulaires') return titreDone;
  if (parcours === 'demarches') return !titreDone;
  return true;
}

export async function nextId() {
  return nextEmployeeId();
}

export async function listEmployees(q = '', parcours = '') {
  const rows = await fetchAllEmployeeRows();
  const queryStr = String(q || '').trim().toLowerCase();
  const parcoursStr = String(parcours || '').trim().toLowerCase();

  const employees = [];
  for (const row of rows) {
    const emp = await assembleEmployee(row);
    if (!matchesParcours(emp, parcoursStr)) continue;
    if (queryStr && !buildSearchBlob(emp).includes(queryStr)) continue;
    employees.push(emp);
  }
  return employees;
}

export { computeParcoursFromEmployee };

export async function getEmployeeById(id) {
  const emp = await fetchEmployeeById(id);
  if (!emp) return null;
  return { ...emp, parcours: computeParcoursFromEmployee(emp) };
}

export async function createEmployee(data) {
  return withTransaction(async (client) => {
    const now = new Date().toISOString();
    const poste = cleanOr(data.poste, '—');
    const jobId = await resolveJobId(poste, client);

    const { rows } = await client.query(
      `INSERT INTO employees (
        nom, prenom, poste, job_id, department_id, nationalite, email, telephone, date_naissance,
        hire_date, termination_date, dossier_status, etape_courante, status, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'IN_PROGRESS', $14::timestamptz, $14::timestamptz)
       RETURNING *`,
      [
        cleanOr(data.nom, 'INCONNU'),
        cleanOr(data.prenom, 'INCONNU'),
        poste,
        jobId,
        data.departmentId || 'DEPT_BTP',
        cleanOr(data.nationalite, '—'),
        cleanEmail(data.email),
        cleanTelephone(data.telephone),
        data.dateNaissance || null,
        data.hireDate || null,
        data.terminationDate || null,
        data.dossierStatus || 'EN_COURS',
        'DOSSIER_OUVERT',
        now,
      ],
    );

    const empRow = rows[0];
    await insertEmptyWorkflowSteps(empRow.id, client);
    return assembleEmployee(empRow, {}, client);
  });
}

export async function updateEmployee(id, data) {
  const existing = await getEmployeeById(id);
  if (!existing) return null;

  await query(
    `UPDATE employees SET
      nom = $2, prenom = $3, poste = $4, nationalite = $5,
      email = $6, telephone = $7,
      date_naissance = $8, department_id = $9, hire_date = $10,
      termination_date = $11, dossier_status = $12,
      status = COALESCE($13, status),
      updated_at = NOW()
     WHERE id = $1`,
    [
      Number(id),
      data.nom != null ? cleanOr(data.nom, 'INCONNU') : existing.nom,
      data.prenom != null ? cleanOr(data.prenom, 'INCONNU') : existing.prenom,
      data.poste != null ? cleanOr(data.poste, '—') : existing.poste,
      data.nationalite != null ? cleanOr(data.nationalite, '—') : existing.nationalite,
      data.email !== undefined ? cleanEmail(data.email) : existing.email,
      data.telephone !== undefined ? cleanTelephone(data.telephone) : existing.telephone,
      data.dateNaissance !== undefined ? data.dateNaissance : existing.dateNaissance,
      data.departmentId !== undefined ? data.departmentId : existing.departmentId,
      data.hireDate !== undefined ? data.hireDate : existing.hireDate,
      data.terminationDate !== undefined ? data.terminationDate : existing.terminationDate,
      data.dossierStatus !== undefined ? data.dossierStatus : existing.dossierStatus,
      data.status !== undefined ? data.status : null,
    ],
  );

  return getEmployeeById(id);
}

export async function deleteEmployee(id) {
  const result = await query('DELETE FROM employees WHERE id = $1', [Number(id)]);
  return result.rowCount > 0;
}

export async function setEtapeCourante(id, etapeKey) {
  const emp = await getEmployeeById(id);
  if (!emp) return { error: 'Employé introuvable', status: 404 };

  const idx = indexEtape(etapeKey);
  if (idx < 0) return { error: 'Étape invalide', status: 400 };
  if (isEtapeLocked(emp.etapes, idx)) {
    return { error: 'Étape bloquée : validez l\'étape précédente', status: 400 };
  }

  await query(
    'UPDATE employees SET etape_courante = $2, updated_at = NOW() WHERE id = $1',
    [Number(id), etapeKey],
  );

  return { data: await getEmployeeById(id) };
}

export async function startStepDeadline(id, etapeKey) {
  const emp = await getEmployeeById(id);
  if (!emp) return { error: 'Employé introuvable', status: 404 };
  if (!isDeadlineStep(etapeKey)) return { error: 'Étape sans délai', status: 400 };

  const step = emp.etapes[etapeKey];
  if (!step || step.done || step.deadlineStartedAt) {
    return { data: emp };
  }

  await query(
    `UPDATE workflow_steps SET deadline_started_at = NOW()
     WHERE employee_id = $1 AND step_key = $2 AND deadline_started_at IS NULL`,
    [Number(id), etapeKey],
  );
  await query('UPDATE employees SET updated_at = NOW() WHERE id = $1', [Number(id)]);

  return { data: await getEmployeeById(id) };
}

export async function updateEtape(id, etapeKey, payload) {
  const emp = await getEmployeeById(id);
  if (!emp) return { error: 'Employé introuvable', status: 404 };
  if (!ETAPE_KEYS.includes(etapeKey)) return { error: 'Étape invalide', status: 400 };

  const current = { ...emp.etapes[etapeKey] };
  const existingDeadline = current.deadlineStartedAt ?? null;

  if (payload.done !== undefined) {
    const idx = indexEtape(etapeKey);
    if (payload.done && idx > 0) {
      const prevKey = ETAPE_KEYS[idx - 1];
      if (!emp.etapes[prevKey]?.done) {
        return { error: 'Validez l\'étape précédente d\'abord', status: 400 };
      }
    }
    current.done = Boolean(payload.done);
    current.doneAt = payload.done
      ? (payload.doneAt || current.doneAt || new Date().toISOString())
      : null;
  }

  if (payload.commentaire !== undefined) {
    current.commentaire = payload.commentaire == null ? '' : String(payload.commentaire);
    await sauverCommentaireEtapeFichier(emp, etapeKey, current.commentaire);
  }

  if (payload.lien !== undefined) {
    const lien = payload.lien == null ? '' : String(payload.lien).trim();
    if (lien && !/^https?:\/\//i.test(lien)) {
      return { error: 'Le lien doit commencer par http:// ou https://', status: 400 };
    }
    current.lien = lien;
  }

  if (
    etapeKey === 'AT_DEPOSEE'
    && payload.lien !== undefined
    && current.lien
    && !current.done
    && !emp.etapes[etapeKey]?.deadlineStartedAt
  ) {
    current.deadlineStartedAt = new Date().toISOString();
  }

  await query(
    `UPDATE workflow_steps SET done = $3, done_at = $4, commentaire = $5, lien = $6, deadline_started_at = $7
     WHERE employee_id = $1 AND step_key = $2`,
    [
      Number(id),
      etapeKey,
      current.done,
      current.doneAt,
      current.commentaire,
      current.lien,
      current.deadlineStartedAt ?? existingDeadline,
    ],
  );

  await query('UPDATE employees SET updated_at = NOW() WHERE id = $1', [Number(id)]);

  if (etapeKey === 'TITRE_SEJOUR' && current.done && !emp.titulaire) {
    const refreshed = await getEmployeeById(id);
    await initTitulaire(refreshed);
  }

  return { data: await getEmployeeById(id) };
}

export async function enrichCommentFromFile(emp) {
  if (!emp?.etapes) return emp;
  const etapes = { ...emp.etapes };
  let changed = false;

  for (const key of ETAPE_KEYS) {
    const step = etapes[key];
    if (!step?.commentaire) {
      const fromFile = await chargerCommentaireEtapeFichier(emp, key);
      if (fromFile) {
        etapes[key] = { ...step, commentaire: fromFile };
        changed = true;
      }
    }
  }

  if (changed) {
    return { ...emp, etapes };
  }
  return emp;
}

export async function upsertEmployeeFromLegacy(empData) {
  const existing = await getEmployeeById(empData.id);
  await upsertEmployeeFull(empData);
  return existing
    ? { action: 'updated', id: empData.id }
    : { action: 'created', id: empData.id };
}

export async function exportAllEmployees() {
  const rows = await fetchAllEmployeeRows();
  const employees = [];
  for (const row of rows) {
    employees.push(await assembleEmployee(row));
  }
  return employees.sort((a, b) => a.id - b.id);
}
