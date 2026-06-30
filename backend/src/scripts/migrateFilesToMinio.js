import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getStorage, ensureStorageReady } from '../services/storage/storageProvider.js';
import { DOSSIERS_DIR, LEGACY_DOSSIERS_DIRS } from '../services/storage/paths.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPORT_DIR = path.resolve(__dirname, '../../data');

function parseArgs(argv) {
  return {
    dryRun: argv.includes('--dry-run'),
    verbose: argv.includes('--verbose'),
  };
}

function collectLocalFiles() {
  const entries = [];
  const roots = [...new Set(LEGACY_DOSSIERS_DIRS.map((d) => path.resolve(d)))];

  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    walkDir(root, root, entries);
  }
  return entries;
}

function walkDir(root, current, entries) {
  for (const name of fs.readdirSync(current)) {
    const full = path.join(current, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      walkDir(root, full, entries);
    } else if (stat.isFile()) {
      const rel = path.relative(root, full).split(path.sep).join('/');
      const folder = rel.split('/')[0];
      if (!folder?.startsWith('DOSSIER_')) continue;
      const key = `dossiers/${rel}`;
      entries.push({ key, localPath: full, size: stat.size });
    }
  }
}

async function main() {
  const { dryRun, verbose } = parseArgs(process.argv.slice(2));
  if (process.env.STORAGE_BACKEND !== 'minio') {
    console.error('STORAGE_BACKEND must be minio for migration');
    process.exit(1);
  }

  await ensureStorageReady();
  const storage = getStorage();
  const files = collectLocalFiles();

  const report = {
    dryRun,
    scannedAt: new Date().toISOString(),
    total: files.length,
    uploaded: 0,
    skipped: 0,
    errors: [],
    files: [],
  };

  for (const file of files) {
    try {
      const exists = await storage.exists(file.key);
      if (exists) {
        report.skipped += 1;
        if (verbose) console.log(`SKIP ${file.key}`);
        continue;
      }
      if (!dryRun) {
        await storage.putFile(file.key, file.localPath);
      }
      report.uploaded += 1;
      report.files.push({ key: file.key, size: file.size });
      if (verbose) console.log(`${dryRun ? 'DRY' : 'UP'} ${file.key}`);
    } catch (err) {
      report.errors.push({ key: file.key, error: err.message });
      console.error(`ERR ${file.key}: ${err.message}`);
    }
  }

  fs.mkdirSync(REPORT_DIR, { recursive: true });
  const reportPath = path.join(REPORT_DIR, `migrate-minio-report${dryRun ? '-dry-run' : ''}.json`);
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`Migration ${dryRun ? '(dry-run) ' : ''}complete: ${report.uploaded} uploaded, ${report.skipped} skipped, ${report.errors.length} errors`);
  console.log(`Report: ${reportPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
