import { query, withTransaction } from './database.js';
import { ETAPE_KEYS } from '../constants/etapes.js';
import { DOCUMENT_TYPES, IDENTITY_DOC_KEYS } from '../constants/documents.js';

function formatDate(val) {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val).slice(0, 10);
}

function formatIso(val) {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return val;
}

function stepsRowsToMap(rows) {
  const etapes = {};
  for (const key of ETAPE_KEYS) {
    etapes[key] = { done: false, doneAt: null, commentaire: '', lien: '', deadlineStartedAt: null };
  }
  for (const row of rows) {
    etapes[row.step_key] = {
      done: row.done,
      doneAt: formatIso(row.done_at),
      commentaire: row.commentaire || '',
      lien: row.lien || '',
      deadlineStartedAt: formatIso(row.deadline_started_at),
    };
  }
  return etapes;
}

function buildPieceIdentiteFromDoc(docRows, typePieceIdentite) {
  const docKey = IDENTITY_DOC_KEYS.includes(typePieceIdentite) ? typePieceIdentite : 'TITRE_SEJOUR';
  const identityDoc = docRows.find((d) => d.doc_key === docKey)
    || docRows.find((d) => d.doc_key === 'TITRE_SEJOUR');
  return {
    numero: identityDoc?.doc_numero || '',
    typeLabel: identityDoc?.doc_type || '',
    dateDelivrance: formatDate(identityDoc?.date_delivrance),
    dateExpiration: formatDate(identityDoc?.date_expiration),
  };
}

function buildTitreSejourFromDocs(docRows, typePieceIdentite = 'TITRE_SEJOUR') {
  const piece = buildPieceIdentiteFromDoc(docRows, typePieceIdentite);
  return {
    numero: piece.numero,
    type: piece.typeLabel,
    dateDelivrance: piece.dateDelivrance,
    dateExpiration: piece.dateExpiration,
  };
}

function titulaireRowToClient(tRow, docRows) {
  if (!tRow) return null;
  const typePieceIdentite = tRow.type_piece_identite || 'TITRE_SEJOUR';
  const pieceIdentite = buildPieceIdentiteFromDoc(docRows, typePieceIdentite);

  const existingByKey = Object.fromEntries(docRows.map((d) => [d.doc_key, d]));
  const documents = DOCUMENT_TYPES.map(({ key }) => {
    const d = existingByKey[key];
    return {
      key,
      label: d?.label || null,
      dateDelivrance: formatDate(d?.date_delivrance),
      dateExpiration: formatDate(d?.date_expiration),
      fichier: d?.fichier || null,
      docNumero: d?.doc_numero || null,
      docType: d?.doc_type || null,
    };
  });
  for (const d of docRows) {
    if (!DOCUMENT_TYPES.some((t) => t.key === d.doc_key) && d.doc_key.startsWith('custom_')) {
      documents.push({
        key: d.doc_key,
        label: d.label,
        dateDelivrance: formatDate(d.date_delivrance),
        dateExpiration: formatDate(d.date_expiration),
        fichier: d.fichier,
        docNumero: d.doc_numero,
        docType: d.doc_type,
      });
    }
  }

  return {
    dateEmbauche: formatDate(tRow.date_embauche),
    typeContrat: tRow.type_contrat,
    photo: tRow.photo,
    permisRequis: tRow.permis_requis,
    typePieceIdentite,
    pieceIdentite,
    titreSejour: buildTitreSejourFromDocs(docRows, typePieceIdentite),
    documents,
    initializedAt: formatIso(tRow.initialized_at),
  };
}

function rowToEmployee(empRow, stepRows, titulaire) {
  const emp = {
    id: empRow.id,
    nom: empRow.nom,
    prenom: empRow.prenom,
    poste: empRow.poste,
    nationalite: empRow.nationalite,
    email: empRow.email || null,
    telephone: empRow.telephone || null,
    dateNaissance: formatDate(empRow.date_naissance),
    departmentId: empRow.department_id || null,
    hireDate: formatDate(empRow.hire_date),
    terminationDate: formatDate(empRow.termination_date),
    dossierStatus: empRow.dossier_status || 'EN_COURS',
    status: empRow.status,
    etapeCourante: empRow.etape_courante,
    etapes: stepsRowsToMap(stepRows),
    createdAt: formatIso(empRow.created_at),
    updatedAt: formatIso(empRow.updated_at),
  };
  if (titulaire) emp.titulaire = titulaire;
  return emp;
}

function syncIdentityDocInMemory(titulaire) {
  const typePieceIdentite = IDENTITY_DOC_KEYS.includes(titulaire.typePieceIdentite)
    ? titulaire.typePieceIdentite
    : 'TITRE_SEJOUR';
  const piece = titulaire.pieceIdentite || titulaire.titreSejour || {};
  const docs = [...(titulaire.documents || [])];
  const idx = docs.findIndex((d) => d.key === typePieceIdentite);
  const identityDoc = {
    key: typePieceIdentite,
    label: idx >= 0 ? docs[idx].label : null,
    dateDelivrance: piece.dateDelivrance || (idx >= 0 ? docs[idx].dateDelivrance : null),
    dateExpiration: piece.dateExpiration || (idx >= 0 ? docs[idx].dateExpiration : null),
    fichier: idx >= 0 ? docs[idx].fichier : null,
    docNumero: piece.numero || piece.docNumero || '',
    docType: piece.typeLabel || piece.type || '',
  };
  if (idx >= 0) docs[idx] = { ...docs[idx], ...identityDoc };
  else docs.push(identityDoc);

  const titreSejour = {
    numero: identityDoc.docNumero,
    type: identityDoc.docType,
    dateDelivrance: identityDoc.dateDelivrance,
    dateExpiration: identityDoc.dateExpiration,
  };

  return {
    ...titulaire,
    typePieceIdentite,
    pieceIdentite: {
      numero: identityDoc.docNumero,
      typeLabel: identityDoc.docType,
      dateDelivrance: identityDoc.dateDelivrance,
      dateExpiration: identityDoc.dateExpiration,
    },
    titreSejour,
    documents: docs,
  };
}

function syncTitreDocInMemory(titulaire) {
  return syncIdentityDocInMemory(titulaire);
}

async function loadWorkflowSteps(employeeId, client = null) {
  const q = client ? client.query.bind(client) : query;
  const { rows } = await q(
    'SELECT * FROM workflow_steps WHERE employee_id = $1 ORDER BY step_key',
    [employeeId],
  );
  return rows;
}

async function loadTitulaire(employeeId, client = null) {
  const q = client ? client.query.bind(client) : query;
  const { rows: tRows } = await q('SELECT * FROM titulaires WHERE employee_id = $1', [employeeId]);
  if (!tRows.length) return null;
  const { rows: docRows } = await q(
    'SELECT * FROM titulaire_documents WHERE employee_id = $1 ORDER BY is_custom, doc_key',
    [employeeId],
  );
  return titulaireRowToClient(tRows[0], docRows);
}

export async function assembleEmployee(empRow, { includeTitulaire = true } = {}, client = null) {
  const steps = await loadWorkflowSteps(empRow.id, client);
  let titulaire = null;
  if (includeTitulaire) {
    titulaire = await loadTitulaire(empRow.id, client);
  }
  return rowToEmployee(empRow, steps, titulaire);
}

export async function fetchEmployeeRow(id) {
  const { rows } = await query('SELECT * FROM employees WHERE id = $1', [Number(id)]);
  return rows[0] || null;
}

export async function fetchEmployeeById(id, options = {}) {
  const row = await fetchEmployeeRow(id);
  if (!row) return null;
  return assembleEmployee(row, options);
}

export async function fetchAllEmployeeRows() {
  const { rows } = await query('SELECT * FROM employees ORDER BY nom, prenom');
  return rows;
}

export async function nextEmployeeId(client = null) {
  const q = client ? client.query.bind(client) : query;
  const { rows } = await q("SELECT nextval('employees_id_seq') AS next_id");
  return Number(rows[0].next_id);
}

export async function resolveJobId(poste, client = null) {
  const q = client ? client.query.bind(client) : query;
  if (!poste || poste === '—') return 'JOB_UNKNOWN';
  const { rows } = await q(
    `SELECT id FROM ref_jobs WHERE title ILIKE $1 LIMIT 1`,
    [`%${poste.trim()}%`],
  );
  return rows[0]?.id || 'JOB_UNKNOWN';
}

export async function insertEmptyWorkflowSteps(employeeId, client) {
  for (const key of ETAPE_KEYS) {
    await client.query(
      `INSERT INTO workflow_steps (employee_id, step_key) VALUES ($1, $2)`,
      [employeeId, key],
    );
  }
}

export async function insertDefaultTitulaireDocuments(employeeId, client) {
  for (const { key } of DOCUMENT_TYPES) {
    await client.query(
      `INSERT INTO titulaire_documents (employee_id, doc_key, is_custom)
       VALUES ($1, $2, FALSE) ON CONFLICT (employee_id, doc_key) DO NOTHING`,
      [employeeId, key],
    );
  }
}

export async function persistTitulaire(employeeId, titulaire, client = null) {
  const q = client ? client.query.bind(client) : query;
  const t = syncIdentityDocInMemory(titulaire);
  const typePieceIdentite = t.typePieceIdentite || 'TITRE_SEJOUR';

  await q(
    `INSERT INTO titulaires (employee_id, date_embauche, type_contrat, photo, permis_requis, type_piece_identite, initialized_at)
     VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7::timestamptz, NOW()))
     ON CONFLICT (employee_id) DO UPDATE SET
       date_embauche = EXCLUDED.date_embauche,
       type_contrat = EXCLUDED.type_contrat,
       photo = EXCLUDED.photo,
       permis_requis = EXCLUDED.permis_requis,
       type_piece_identite = EXCLUDED.type_piece_identite`,
    [
      employeeId,
      t.dateEmbauche || null,
      t.typeContrat || null,
      t.photo || null,
      Boolean(t.permisRequis),
      typePieceIdentite,
      t.initializedAt || null,
    ],
  );

  if (t.documents?.length) {
    for (const doc of t.documents) {
      const isIdentity = doc.key === typePieceIdentite;
      await q(
        `INSERT INTO titulaire_documents
          (employee_id, doc_key, label, doc_numero, doc_type, date_delivrance, date_expiration, fichier, is_custom)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (employee_id, doc_key) DO UPDATE SET
          label = EXCLUDED.label,
          doc_numero = EXCLUDED.doc_numero,
          doc_type = EXCLUDED.doc_type,
          date_delivrance = EXCLUDED.date_delivrance,
          date_expiration = EXCLUDED.date_expiration,
          fichier = EXCLUDED.fichier,
          is_custom = EXCLUDED.is_custom`,
        [
          employeeId,
          doc.key,
          doc.label || null,
          isIdentity ? (doc.docNumero || t.pieceIdentite?.numero || '') : (doc.docNumero || null),
          isIdentity ? (doc.docType || t.pieceIdentite?.typeLabel || '') : (doc.docType || null),
          doc.dateDelivrance || null,
          doc.dateExpiration || null,
          doc.fichier || null,
          doc.key.startsWith('custom_'),
        ],
      );
    }
  }
}

function inferStatus(empData) {
  if (empData.status) return empData.status;
  if (empData.titulaire || empData.etapes?.TITRE_SEJOUR?.done) return 'ACTIVE';
  return 'IN_PROGRESS';
}

export async function upsertEmployeeFull(empData, client = null) {
  const run = async (c) => {
    const now = new Date().toISOString();
    const jobId = empData.job_id || await resolveJobId(empData.poste, c);
    const status = inferStatus(empData);

    await c.query(
      `INSERT INTO employees (
        id, nom, prenom, poste, job_id, department_id, nationalite, email, telephone, date_naissance,
        gender, status, etape_courante, hire_date, termination_date, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, COALESCE($16::timestamptz, NOW()), $17::timestamptz)
       ON CONFLICT (id) DO UPDATE SET
         nom = EXCLUDED.nom,
         prenom = EXCLUDED.prenom,
         poste = EXCLUDED.poste,
         job_id = EXCLUDED.job_id,
         department_id = EXCLUDED.department_id,
         nationalite = EXCLUDED.nationalite,
         email = EXCLUDED.email,
         telephone = EXCLUDED.telephone,
         date_naissance = EXCLUDED.date_naissance,
         gender = EXCLUDED.gender,
         status = EXCLUDED.status,
         etape_courante = EXCLUDED.etape_courante,
         hire_date = EXCLUDED.hire_date,
         termination_date = EXCLUDED.termination_date,
         updated_at = EXCLUDED.updated_at`,
      [
        empData.id,
        empData.nom,
        empData.prenom,
        empData.poste,
        jobId,
        empData.department_id || 'DEPT_BTP',
        empData.nationalite,
        empData.email || null,
        empData.telephone || null,
        empData.dateNaissance || null,
        empData.gender || null,
        status,
        empData.etapeCourante || 'DOSSIER_OUVERT',
        empData.titulaire?.dateEmbauche || empData.hire_date || null,
        empData.termination_date || null,
        empData.createdAt || now,
        empData.updatedAt || now,
      ],
    );

    await c.query(
      `SELECT setval('employees_id_seq', GREATEST((SELECT MAX(id) FROM employees), $1))`,
      [empData.id],
    );

    if (empData.etapes) {
      for (const key of ETAPE_KEYS) {
        const step = empData.etapes[key] || {};
        await c.query(
          `INSERT INTO workflow_steps (employee_id, step_key, done, done_at, commentaire, lien, deadline_started_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (employee_id, step_key) DO UPDATE SET
             done = EXCLUDED.done,
             done_at = EXCLUDED.done_at,
             commentaire = EXCLUDED.commentaire,
             lien = EXCLUDED.lien,
             deadline_started_at = EXCLUDED.deadline_started_at`,
          [
            empData.id,
            key,
            Boolean(step.done),
            step.doneAt || null,
            step.commentaire || '',
            step.lien || '',
            step.deadlineStartedAt || null,
          ],
        );
      }
    } else {
      await insertEmptyWorkflowSteps(empData.id, c);
    }

    if (empData.titulaire) {
      const t = { ...empData.titulaire };
      const typePieceIdentite = t.typePieceIdentite || 'TITRE_SEJOUR';
      if ((t.pieceIdentite || t.titreSejour) && t.documents) {
        const docs = [...t.documents];
        const idx = docs.findIndex((d) => d.key === typePieceIdentite);
        const piece = t.pieceIdentite || t.titreSejour;
        if (idx >= 0 && piece) {
          docs[idx] = {
            ...docs[idx],
            docNumero: piece.numero,
            docType: piece.typeLabel || piece.type,
            dateDelivrance: piece.dateDelivrance || docs[idx].dateDelivrance,
            dateExpiration: piece.dateExpiration || docs[idx].dateExpiration,
          };
        }
        t.documents = docs;
      }
      await persistTitulaire(empData.id, t, c);
    }
  };

  if (client) return run(client);
  return withTransaction(run);
}
