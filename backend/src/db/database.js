import { MongoClient } from 'mongodb';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const DB_NAME = process.env.MONGODB_DB || 'rh_suivi';

let client = null;
let db = null;

export async function initDatabase() {
  if (db) return db;
  client = new MongoClient(MONGODB_URI);
  await client.connect();
  db = client.db(DB_NAME);
  return db;
}

export function getDb() {
  if (!db) throw new Error('Database not initialized. Call initDatabase() first.');
  return db;
}

export function getCollection(name) {
  return getDb().collection(name);
}

export async function initSchema() {
  const employees = getCollection('employees');
  await employees.createIndex({ id: 1 }, { unique: true });
  await employees.createIndex({ nom: 1, prenom: 1 });
}
