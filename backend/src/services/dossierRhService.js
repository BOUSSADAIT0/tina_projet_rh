import { query } from '../db/database.js';
import { fetchEmployeeById } from '../db/employeeRepository.js';
import {
  DOSSIER_CATEGORIES,
  DOSSIER_CATEGORY_GROUPS,
  DOSSIER_STATUS,
  isAllowedExtension,
  getCategoryByKey,
  getDossierCategoriesForEmployee,
} from '../constants/dossierCategories.js';
import {
  copierDossierRhFile,
  listerDossierRhFiles,
  getDossierRhFileRef,
  deleteDossierRhFile,
  moveDossierRhFile,
  copierDocumentTitulaire,
  getDocumentTitulaireRef,
  materializeForReading,
} from './storageService.js';
import { setDocumentFile, applyDocumentExtraction } from './titulaireService.js';
import { analyzeDocumentFile } from './documentReaderService.js';
import path from 'path';
import { safeFilename } from './storage/objectKeys.js';

export function listCategories() {
  return {
    groups: DOSSIER_CATEGORY_GROUPS,
    categories: DOSSIER_CATEGORIES,
  };
}

export async function getEmployeeDossier(employeeId) {
  const emp = await fetchEmployeeById(employeeId);
  if (!emp) return null;

  const { rows: fileRows } = await query(
    `SELECT id, category_key, filename, date_delivrance, date_expiration, uploaded_at
     FROM employee_dossier_files
     WHERE employee_id = $1
     ORDER BY category_key, filename`,
    [Number(employeeId)],
  );

  const filesByCategory = {};
  for (const row of fileRows) {
    if (!filesByCategory[row.category_key]) filesByCategory[row.category_key] = [];
    filesByCategory[row.category_key].push({
      id: row.id,
      filename: row.filename,
      dateDelivrance: row.date_delivrance,
      dateExpiration: row.date_expiration,
      uploadedAt: row.uploaded_at,
    });
  }

  for (const cat of getDossierCategoriesForEmployee(emp.nationalite)) {
    if (!filesByCategory[cat.key]) {
      const diskFiles = await listerDossierRhFiles(emp, cat.key);
      if (diskFiles.length > 0) {
        filesByCategory[cat.key] = diskFiles.map((filename) => ({ filename, synced: true }));
      }
    }
  }

  const visibleCategories = getDossierCategoriesForEmployee(emp.nationalite);

  return {
    employeeId: emp.id,
    dossierStatus: emp.dossierStatus || DOSSIER_STATUS.EN_COURS,
    nationalite: emp.nationalite,
    categories: visibleCategories.map((cat) => ({
      ...cat,
      files: filesByCategory[cat.key] || [],
    })),
  };
}

export async function updateDossierStatus(employeeId, status) {
  if (!DOSSIER_STATUS[status]) {
    return { error: 'Statut dossier invalide', status: 400 };
  }
  const emp = await fetchEmployeeById(employeeId);
  if (!emp) return { error: 'Employé introuvable', status: 404 };

  await query(
    'UPDATE employees SET dossier_status = $2, updated_at = NOW() WHERE id = $1',
    [Number(employeeId), status],
  );
  return { data: await getEmployeeDossier(employeeId) };
}

export async function uploadDossierFile(employeeId, categoryKey, sourcePath, originalName) {
  const emp = await fetchEmployeeById(employeeId);
  if (!emp) return { error: 'Employé introuvable', status: 404 };
  if (!getCategoryByKey(categoryKey)) {
    return { error: 'Catégorie invalide', status: 400 };
  }
  if (!isAllowedExtension(originalName)) {
    return { error: 'Extension de fichier non autorisée', status: 400 };
  }

  const { filename } = await copierDossierRhFile(emp, categoryKey, sourcePath, originalName);
  const { rows } = await query(
    `INSERT INTO employee_dossier_files (employee_id, category_key, filename)
     VALUES ($1, $2, $3)
     ON CONFLICT (employee_id, category_key, filename) DO UPDATE SET uploaded_at = NOW()
     RETURNING id, category_key, filename, uploaded_at`,
    [Number(employeeId), categoryKey, filename],
  );

  const category = getCategoryByKey(categoryKey);
  if (category?.mapsToDocKey) {
    const { filename: titFilename } = await copierDocumentTitulaire(
      emp, category.mapsToDocKey, sourcePath, originalName,
    );
    await setDocumentFile(employeeId, category.mapsToDocKey, titFilename);
    try {
      const ref = await getDocumentTitulaireRef(emp, category.mapsToDocKey, titFilename);
      const filePath = await materializeForReading(ref.objectKey);
      const extraction = await analyzeDocumentFile(filePath);
      if (extraction.dateDelivrance || extraction.dateExpiration) {
        await applyDocumentExtraction(
          employeeId, category.mapsToDocKey, extraction, { overwrite: true },
        );
      }
    } catch {
      /* OCR optionnel */
    }
  }

  return { data: rows[0], dossier: await getEmployeeDossier(employeeId) };
}

export async function deleteDossierFileRecord(employeeId, categoryKey, filename) {
  const emp = await fetchEmployeeById(employeeId);
  if (!emp) return { error: 'Employé introuvable', status: 404 };

  await deleteDossierRhFile(emp, categoryKey, filename);
  await query(
    'DELETE FROM employee_dossier_files WHERE employee_id = $1 AND category_key = $2 AND filename = $3',
    [Number(employeeId), categoryKey, filename],
  );
  return { data: await getEmployeeDossier(employeeId) };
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

async function syncTitulaireFromDossierFile(emp, categoryKey, sourcePath, originalName) {
  const category = getCategoryByKey(categoryKey);
  if (!category?.mapsToDocKey) return;

  const { filename: titFilename } = await copierDocumentTitulaire(
    emp, category.mapsToDocKey, sourcePath, originalName,
  );
  await setDocumentFile(emp.id, category.mapsToDocKey, titFilename);
  try {
    const ref = await getDocumentTitulaireRef(emp, category.mapsToDocKey, titFilename);
    const filePath = await materializeForReading(ref.objectKey);
    const extraction = await analyzeDocumentFile(filePath);
    if (extraction.dateDelivrance || extraction.dateExpiration) {
      await applyDocumentExtraction(
        emp.id, category.mapsToDocKey, extraction, { overwrite: true },
      );
    }
  } catch {
    /* OCR optionnel */
  }
}

export async function moveDossierFileRecord(employeeId, { filename, fromCategoryKey, toCategoryKey }) {
  const emp = await fetchEmployeeById(employeeId);
  if (!emp) return { error: 'Employé introuvable', status: 404 };
  if (!getCategoryByKey(fromCategoryKey) || !getCategoryByKey(toCategoryKey)) {
    return { error: 'Catégorie invalide', status: 400 };
  }
  if (fromCategoryKey === toCategoryKey) {
    return { data: await getEmployeeDossier(employeeId) };
  }

  const { rows: existingRows } = await query(
    `SELECT date_delivrance, date_expiration FROM employee_dossier_files
     WHERE employee_id = $1 AND category_key = $2 AND filename = $3`,
    [Number(employeeId), fromCategoryKey, filename],
  );
  if (!existingRows.length) {
    return { error: 'Fichier introuvable dans la catégorie source', status: 404 };
  }

  const destExisting = await listerDossierRhFiles(emp, toCategoryKey);
  const destName = uniqueDestFilename(destExisting, filename);

  const srcRef = await getDossierRhFileRef(emp, fromCategoryKey, filename);
  const tmpPath = await materializeForReading(srcRef.objectKey);

  await moveDossierRhFile(emp, fromCategoryKey, toCategoryKey, filename, destName);

  await query(
    'DELETE FROM employee_dossier_files WHERE employee_id = $1 AND category_key = $2 AND filename = $3',
    [Number(employeeId), fromCategoryKey, filename],
  );
  await query(
    `INSERT INTO employee_dossier_files
      (employee_id, category_key, filename, date_delivrance, date_expiration)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (employee_id, category_key, filename) DO UPDATE SET uploaded_at = NOW()`,
    [
      Number(employeeId),
      toCategoryKey,
      destName,
      existingRows[0].date_delivrance,
      existingRows[0].date_expiration,
    ],
  );

  await syncTitulaireFromDossierFile(emp, toCategoryKey, tmpPath, destName);

  return { data: await getEmployeeDossier(employeeId), filename: destName };
}

/** Sync dossier RH when a titulaire document file is moved between mapped doc keys. */
export async function syncDossierMoveForTitulaireDoc(employeeId, {
  fromDocKey,
  toDocKey,
  sourceFilename,
}) {
  const fromCategory = DOSSIER_CATEGORIES.find((c) => c.mapsToDocKey === fromDocKey)?.key;
  const toCategory = DOSSIER_CATEGORIES.find((c) => c.mapsToDocKey === toDocKey)?.key;
  if (!fromCategory || !toCategory || fromCategory === toCategory) {
    return { skipped: true };
  }

  const { rows } = await query(
    `SELECT 1 FROM employee_dossier_files
     WHERE employee_id = $1 AND category_key = $2 AND filename = $3`,
    [Number(employeeId), fromCategory, sourceFilename],
  );
  if (!rows.length) return { skipped: true };

  return moveDossierFileRecord(Number(employeeId), {
    filename: sourceFilename,
    fromCategoryKey: fromCategory,
    toCategoryKey: toCategory,
  });
}

export async function streamDossierFile(employeeId, categoryKey, filename) {
  const emp = await fetchEmployeeById(employeeId);
  if (!emp) return { error: 'Employé introuvable', status: 404 };
  const ref = await getDossierRhFileRef(emp, categoryKey, filename);
  return { ref, emp };
}

export async function computeDossierRhStats() {
  const { rows: employees } = await query(`
    SELECT e.id, e.dossier_status,
      COUNT(DISTINCT f.category_key) FILTER (WHERE f.id IS NOT NULL) AS categories_with_files
    FROM employees e
    LEFT JOIN employee_dossier_files f ON f.employee_id = e.id
    WHERE e.status != 'TERMINATED'
    GROUP BY e.id, e.dossier_status
  `).catch(() => ({ rows: [] }));

  if (employees.length === 0) {
    return {
      dossiersEnCours: 0,
      visitesMedicalesExpirees: 0,
      habilitationsManquantes: 0,
      contratsManquants: 0,
      tauxCompletudeMoyen: 0,
    };
  }

  const totalCategories = DOSSIER_CATEGORIES.length;
  let completenessSum = 0;
  let dossiersEnCours = 0;
  let visitesMedicalesExpirees = 0;
  let habilitationsManquantes = 0;
  let contratsManquants = 0;

  for (const row of employees) {
    if (row.dossier_status === DOSSIER_STATUS.EN_COURS) dossiersEnCours += 1;
    completenessSum += (Number(row.categories_with_files) / totalCategories) * 100;

    const { rows: vm } = await query(
      `SELECT 1 FROM employee_dossier_files
       WHERE employee_id = $1 AND category_key = 'VISITE_MEDICALE'
         AND date_expiration IS NOT NULL AND date_expiration < CURRENT_DATE
       LIMIT 1`,
      [row.id],
    );
    if (vm.length) visitesMedicalesExpirees += 1;

    const { rows: hab } = await query(
      `SELECT 1 FROM employee_dossier_files WHERE employee_id = $1 AND category_key = 'HABILITATION' LIMIT 1`,
      [row.id],
    );
    if (!hab.length) habilitationsManquantes += 1;

    const { rows: ctr } = await query(
      `SELECT 1 FROM employee_dossier_files WHERE employee_id = $1 AND category_key = 'CONTRAT' LIMIT 1`,
      [row.id],
    );
    if (!ctr.length) contratsManquants += 1;
  }

  return {
    dossiersEnCours,
    visitesMedicalesExpirees,
    habilitationsManquantes,
    contratsManquants,
    tauxCompletudeMoyen: Math.round((completenessSum / employees.length) * 10) / 10,
  };
}
