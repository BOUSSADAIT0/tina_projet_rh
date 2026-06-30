/**
 * Tests import manuel (upload dossier) — nécessite PostgreSQL
 * Usage: node backend/src/scripts/importUploadTest.js
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { initDatabase, initSchema } from '../db/database.js';
import { ensureStorageReady } from '../services/storage/storageProvider.js';
import { stageUploadJob, executeUploadJob } from '../services/importPipelineService.js';
import { buildImportDebugReport } from '../services/importDebugService.js';
import { getImportJob, getSuggestions, getDistinctEmployeesInJob, getEmployeesInJob } from '../db/importJobRepository.js';
import { deleteEmployee } from '../services/employeeService.js';
import { shutdownDocumentReader } from '../services/documentReaderService.js';

let passed = 0;
let failed = 0;

function ok(label) {
  passed += 1;
  console.log(`  OK  ${label}`);
}

function fail(label, err) {
  failed += 1;
  console.error(`  FAIL ${label}:`, err?.message || err);
}

async function main() {
  console.log('Import upload tests\n');

  await initDatabase();
  await initSchema();
  await ensureStorageReady();

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'rh-import-upload-'));
  const contratDir = path.join(tmpRoot, 'CONTRAT');
  const cvDir = path.join(tmpRoot, 'CV');
  fs.mkdirSync(contratDir, { recursive: true });
  fs.mkdirSync(cvDir, { recursive: true });
  fs.writeFileSync(
    path.join(contratDir, 'contrat.pdf'),
    'Contrat CDI - Poste: Chef de chantier - Embauche 2024-03-01',
  );
  fs.writeFileSync(path.join(cvDir, 'cv.pdf'), 'CV - Paul MARTIN - Expérience 10 ans');

  process.env.IMPORT_LLM_ENABLED = 'false';
  process.env.IMPORT_DRY_RUN = 'true';

  const multerFiles = [
    {
      path: path.join(contratDir, 'contrat.pdf'),
      originalname: 'contrat.pdf',
    },
    {
      path: path.join(cvDir, 'cv.pdf'),
      originalname: 'cv.pdf',
    },
  ];
  const paths = [
    'MARTIN_PAUL/CONTRAT/contrat.pdf',
    'MARTIN_PAUL/CV/cv.pdf',
  ];

  let createdEmployeeId = null;

  try {
    const { jobId } = await stageUploadJob({
      files: multerFiles,
      paths,
      skipLlm: true,
    });

    if (jobId) ok('stageUploadJob returns jobId');
    else fail('stageUploadJob returns jobId', 'no id');

    const staged = await getImportJob(jobId);
    if (staged?.status === 'RUNNING') ok('staged job RUNNING');
    else fail('staged job status', staged?.status);

    const result = await executeUploadJob(jobId);

    if (result.job?.id) ok('executeUploadJob completes');
    else fail('executeUploadJob completes', 'no job');

    const job = await getImportJob(jobId);
    if (job?.source === 'UPLOAD') ok('job source UPLOAD');
    else fail('job source', job?.source);

    if (job?.dry_run === false) ok('job not dry-run');
    else fail('job dry_run', job?.dry_run);

    if (job?.status === 'PENDING_REVIEW') ok('job status PENDING_REVIEW');
    else fail('job status', job?.status);

    if ((result.stats.filesScanned || 0) >= 2) ok('files scanned');
    else fail('files scanned', result.stats.filesScanned);

    if (job.stats?.progress?.phase === 'done') ok('progress done');
    else fail('progress', job.stats?.progress?.phase);

    if (job.stats?.parcours === 'demarche') ok('parcours demarche (contrat sans titre)');
    else fail('parcours', job.stats?.parcours);

    const employees = await getEmployeesInJob(jobId);
    if (employees.length === 1 && employees[0].prenom && employees[0].nom) {
      ok('job enriched with employee name');
    } else {
      fail('employee names', employees);
    }

    const debug = buildImportDebugReport(job, [], []);
    if (debug.checks) ok('debug report checks');

    const empIds = await getDistinctEmployeesInJob(jobId);
    if (empIds.length === 1) {
      createdEmployeeId = empIds[0];
      ok('employee created from folder name');
      const suggestions = await getSuggestions(jobId, createdEmployeeId);
      if (Array.isArray(suggestions) && suggestions.length === 0) ok('no suggestions when LLM off');
    } else {
      fail('employee created', empIds.length);
    }
  } catch (e) {
    fail('upload pipeline run', e);
  } finally {
    if (createdEmployeeId) {
      try {
        await deleteEmployee(createdEmployeeId);
        ok('cleanup employee');
      } catch (e) {
        fail('cleanup', e);
      }
    }
    fs.rmSync(tmpRoot, { recursive: true, force: true });
    await shutdownDocumentReader();
  }

  console.log(`\nRésultat: ${passed} OK, ${failed} FAIL`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error('Fatal:', e);
  process.exit(1);
});
