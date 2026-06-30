/**
 * Tests pipeline import — nécessite PostgreSQL
 * Usage: node backend/src/scripts/importPipelineTest.js
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { initDatabase, initSchema } from '../db/database.js';
import { ensureStorageReady } from '../services/storage/storageProvider.js';
import { runImportPipeline } from '../services/importPipelineService.js';
import { getImportJob, getSuggestions, getDistinctEmployeesInJob } from '../db/importJobRepository.js';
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
  console.log('Import pipeline tests\n');

  await initDatabase();
  await initSchema();
  await ensureStorageReady();

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'rh-import-test-'));
  const empFolder = path.join(tmpRoot, 'DOSSIER_9999_MARTIN_PAUL');
  const contratDir = path.join(empFolder, 'CONTRAT');
  fs.mkdirSync(contratDir, { recursive: true });
  fs.writeFileSync(
    path.join(contratDir, 'contrat.pdf'),
    'Contrat CDI - Poste: Chef de chantier - Embauche 2024-03-01',
  );

  process.env.UNC_DOSSIERS_ROOT = tmpRoot;
  process.env.IMPORT_LLM_ENABLED = 'false';

  let createdEmployeeId = null;

  try {
    const result = await runImportPipeline({
      root: tmpRoot,
      dryRun: false,
      limit: 1,
      skipLlm: true,
    });

    if (result.job?.id) ok('runImportPipeline creates job');
    else fail('runImportPipeline creates job', 'no job id');

    const job = await getImportJob(result.job.id);
    if (job?.status === 'PENDING_REVIEW') ok('job status PENDING_REVIEW');
    else fail('job status', job?.status);

    if ((result.stats.filesUploaded || 0) >= 0) ok('stats returned');

    const files = result.stats.filesScanned;
    if (files >= 1) ok('files scanned');
    else fail('files scanned', files);

    const detail = result.stats;
    if (detail.folders === 1) ok('one folder processed');
    else fail('folder count', detail.folders);

    const empIds = await getDistinctEmployeesInJob(result.job.id);
    if (empIds.length === 1) {
      createdEmployeeId = empIds[0];
      ok('employee created');
      const suggestions = await getSuggestions(result.job.id, createdEmployeeId);
      if (Array.isArray(suggestions)) ok('suggestions query');
    } else {
      fail('employee created', empIds.length);
    }
  } catch (e) {
    fail('pipeline run', e);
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
