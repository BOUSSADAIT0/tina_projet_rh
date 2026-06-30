/**
 * Migration one-shot MongoDB → PostgreSQL rh_oltp
 * Usage: MONGODB_URI=mongodb://localhost:27017 node backend/src/scripts/migrateMongoToPostgres.js
 */
import { MongoClient } from 'mongodb';
import { initDatabase, initSchema } from '../db/database.js';
import { upsertEmployeeFull } from '../db/employeeRepository.js';
import { ETAPE_KEYS } from '../constants/etapes.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const MONGODB_DB = process.env.MONGODB_DB || 'rh_suivi';

function toClient(doc) {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return rest;
}

async function main() {
  console.log('Connexion MongoDB...');
  const mongo = new MongoClient(MONGODB_URI);
  await mongo.connect();
  const col = mongo.db(MONGODB_DB).collection('employees');
  const docs = await col.find().sort({ id: 1 }).toArray();
  await mongo.close();

  if (!docs.length) {
    console.log('Aucun employé dans MongoDB — rien à migrer.');
    process.exit(0);
  }

  console.log(`Migration de ${docs.length} employé(s) vers rh_oltp...`);
  await initDatabase();
  await initSchema();

  let migrated = 0;
  for (const raw of docs) {
    const emp = toClient(raw);
    if (!emp.etapes) {
      emp.etapes = {};
      for (const key of ETAPE_KEYS) {
        emp.etapes[key] = { done: false, doneAt: null, commentaire: '', lien: '' };
      }
    }
    await upsertEmployeeFull(emp);
    migrated += 1;
    console.log(`  ✓ ${emp.id} — ${emp.prenom} ${emp.nom}`);
  }

  console.log(`Migration terminée : ${migrated} employé(s).`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Erreur migration:', err.message);
  process.exit(1);
});
