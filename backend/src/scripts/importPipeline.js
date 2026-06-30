import { initDatabase, initSchema } from '../db/database.js';
import { ensureStorageReady } from '../services/storage/storageProvider.js';
import { runImportPipeline } from '../services/importPipelineService.js';
import { shutdownDocumentReader } from '../services/documentReaderService.js';

function parseArgs(argv) {
  const out = {
    dryRun: argv.includes('--dry-run'),
    skipLlm: argv.includes('--skip-llm'),
    limit: null,
    employeeId: null,
    jobId: null,
  };
  for (const arg of argv) {
    if (arg.startsWith('--limit=')) out.limit = Number(arg.split('=')[1]);
    if (arg.startsWith('--employee-id=')) out.employeeId = Number(arg.split('=')[1]);
    if (arg.startsWith('--job-id=')) out.jobId = Number(arg.split('=')[1]);
  }
  return out;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  await initDatabase();
  await initSchema();
  await ensureStorageReady();

  try {
    const result = await runImportPipeline(opts);
    console.log(`Pipeline job #${result.job.id} — status ${result.job.status}`);
    console.log(JSON.stringify(result.stats, null, 2));
    if (result.warnings?.length) console.log('Warnings:', result.warnings.join('; '));
    process.exit(0);
  } finally {
    await shutdownDocumentReader();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
