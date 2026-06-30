import { query } from '../db/database.js';

export async function createImportJob({ source = 'UNC', dryRun, rootPath, createdBy = null }) {
  const { rows } = await query(
    `INSERT INTO import_jobs (source, status, dry_run, root_path, created_by)
     VALUES ($1, 'RUNNING', $2, $3, $4)
     RETURNING *`,
    [source, Boolean(dryRun), rootPath || null, createdBy],
  );
  return rows[0];
}

export async function updateImportJob(id, { status, stats, warnings }) {
  const sets = ['updated_at = NOW()'];
  const params = [Number(id)];
  let n = 2;
  if (status) {
    sets.push(`status = $${n}`);
    params.push(status);
    n += 1;
  }
  if (stats !== undefined) {
    sets.push(`stats = $${n}::jsonb`);
    params.push(JSON.stringify(stats));
    n += 1;
  }
  if (warnings !== undefined) {
    sets.push(`warnings = $${n}::jsonb`);
    params.push(JSON.stringify(warnings));
    n += 1;
  }
  const { rows } = await query(
    `UPDATE import_jobs SET ${sets.join(', ')} WHERE id = $1 RETURNING *`,
    params,
  );
  return rows[0];
}

function parseStats(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return { ...raw };
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export async function patchImportJobProgress(id, { progress, debugEntry, statsPatch, warnings } = {}) {
  const job = await getImportJob(id);
  if (!job) return null;

  const stats = parseStats(job.stats);
  if (progress) stats.progress = progress;
  if (statsPatch) Object.assign(stats, statsPatch);
  if (debugEntry) {
    if (!Array.isArray(stats.debugLog)) stats.debugLog = [];
    stats.debugLog.push({
      at: new Date().toISOString(),
      ...debugEntry,
    });
  }

  return updateImportJob(id, {
    stats,
    ...(warnings !== undefined ? { warnings } : {}),
  });
}

export async function getImportJob(id) {
  const { rows } = await query('SELECT * FROM import_jobs WHERE id = $1', [Number(id)]);
  return rows[0] || null;
}

export async function deleteImportJob(id) {
  const result = await query('DELETE FROM import_jobs WHERE id = $1', [Number(id)]);
  return result.rowCount > 0;
}

export async function listImportJobs(limit = 50) {
  const { rows } = await query(
    `SELECT j.*,
       (SELECT COUNT(DISTINCT employee_id) FROM import_job_files f WHERE f.job_id = j.id AND f.employee_id IS NOT NULL) AS employee_count,
       (SELECT COUNT(*) FROM import_suggestions s WHERE s.job_id = j.id) AS suggestion_count
     FROM import_jobs j
     ORDER BY j.created_at DESC
     LIMIT $1`,
    [limit],
  );
  return rows;
}

export async function getEmployeesInJob(jobId) {
  const { rows } = await query(
    `SELECT DISTINCT e.id, e.prenom, e.nom
     FROM import_job_files f
     JOIN employees e ON e.id = f.employee_id
     WHERE f.job_id = $1 AND f.employee_id IS NOT NULL
     ORDER BY e.nom, e.prenom`,
    [Number(jobId)],
  );
  return rows.map((r) => ({ id: r.id, prenom: r.prenom, nom: r.nom }));
}

export async function getEmployeesByJobIds(jobIds) {
  if (!jobIds.length) return {};
  const { rows } = await query(
    `SELECT DISTINCT f.job_id, e.id, e.prenom, e.nom
     FROM import_job_files f
     JOIN employees e ON e.id = f.employee_id
     WHERE f.job_id = ANY($1::int[]) AND f.employee_id IS NOT NULL
     ORDER BY f.job_id, e.nom, e.prenom`,
    [jobIds],
  );
  const map = {};
  for (const r of rows) {
    if (!map[r.job_id]) map[r.job_id] = [];
    map[r.job_id].push({ id: r.id, prenom: r.prenom, nom: r.nom });
  }
  return map;
}

export async function insertJobFile(row) {
  const { rows } = await query(
    `INSERT INTO import_job_files
      (job_id, employee_id, folder_name, category_key, filename, file_path,
       ocr_text, ocr_method, ocr_status, ocr_error, extracted_meta,
       date_delivrance, date_expiration)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12, $13)
     RETURNING *`,
    [
      row.jobId,
      row.employeeId || null,
      row.folderName || null,
      row.categoryKey || null,
      row.filename || null,
      row.filePath || null,
      row.ocrText || null,
      row.ocrMethod || null,
      row.ocrStatus || 'PENDING',
      row.ocrError || null,
      row.extractedMeta ? JSON.stringify(row.extractedMeta) : null,
      row.dateDelivrance || null,
      row.dateExpiration || null,
    ],
  );
  return rows[0];
}

export async function getJobFiles(jobId, employeeId = null) {
  const params = [Number(jobId)];
  let sql = 'SELECT * FROM import_job_files WHERE job_id = $1';
  if (employeeId) {
    sql += ' AND employee_id = $2';
    params.push(Number(employeeId));
  }
  sql += ' ORDER BY folder_name, category_key, filename';
  const { rows } = await query(sql, params);
  return rows;
}

export async function insertSuggestion(row) {
  const { rows } = await query(
    `INSERT INTO import_suggestions
      (job_id, employee_id, field_path, suggested_value, current_value, confidence, source_file, reason, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'PENDING')
     RETURNING *`,
    [
      row.jobId,
      row.employeeId,
      row.fieldPath,
      row.suggestedValue != null ? String(row.suggestedValue) : null,
      row.currentValue != null ? String(row.currentValue) : null,
      row.confidence || null,
      row.sourceFile || null,
      row.reason || null,
    ],
  );
  return rows[0];
}

export async function getSuggestions(jobId, employeeId) {
  const { rows } = await query(
    `SELECT * FROM import_suggestions
     WHERE job_id = $1 AND employee_id = $2
     ORDER BY field_path`,
    [Number(jobId), Number(employeeId)],
  );
  return rows;
}

export async function getDistinctEmployeesInJob(jobId) {
  const { rows } = await query(
    `SELECT DISTINCT employee_id FROM import_job_files
     WHERE job_id = $1 AND employee_id IS NOT NULL
     ORDER BY employee_id`,
    [Number(jobId)],
  );
  return rows.map((r) => r.employee_id);
}

export async function insertReview(row) {
  const { rows } = await query(
    `INSERT INTO import_reviews (suggestion_id, decision, final_value, reviewed_by)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [row.suggestionId, row.decision, row.finalValue != null ? String(row.finalValue) : null, row.reviewedBy || null],
  );
  await query(
    `UPDATE import_suggestions SET status = $2 WHERE id = $1`,
    [row.suggestionId, row.decision === 'REJECTED' ? 'REJECTED' : 'ACCEPTED'],
  );
  return rows[0];
}

export async function countPendingSuggestions(jobId) {
  const { rows } = await query(
    `SELECT COUNT(*)::int AS n FROM import_suggestions
     WHERE job_id = $1 AND status = 'PENDING'`,
    [Number(jobId)],
  );
  return rows[0]?.n || 0;
}
