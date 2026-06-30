/**
 * Export manuel MongoDB → fichier JSON (bronze layer)
 * Usage: node data/scripts/export_mongodb.js [output_path]
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const API_URL = process.env.RH_EXPORT_API_URL || 'http://localhost:3002/api/export/employees';
const API_KEY = process.env.RH_EXPORT_API_KEY || process.env.EXPORT_API_KEY || 'dev-export-key';

const today = new Date().toISOString().slice(0, 10);
const defaultOut = path.resolve(__dirname, '..', 'lake', 'bronze', 'employees', `ingest_date=${today}`, 'data.json');

async function main() {
  const outPath = process.argv[2] || defaultOut;
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const res = await fetch(API_URL, {
    headers: { 'X-API-Key': API_KEY },
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Export API ${res.status}: ${body}`);
  }

  const data = await res.json();
  fs.writeFileSync(outPath, JSON.stringify(data, null, 2), 'utf8');
  console.log(`Export OK: ${data.employeeCount} employés → ${outPath}`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
