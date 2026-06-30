import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDatabase, query } from '../db/database.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SQL_PATH = path.resolve(__dirname, '../../../data/warehouse/init/07_dossier_rh.sql');

async function main() {
  await initDatabase();
  const { rows } = await query(`
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'employee_dossier_files'
  `);
  if (rows.length > 0) {
    console.log('Dossier RH schema already applied');
    return;
  }

  const sql = fs.readFileSync(SQL_PATH, 'utf8');
  const statements = sql
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith('\\connect'));

  for (const stmt of statements) {
    await query(stmt);
  }
  console.log('Dossier RH schema applied');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
