import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DOSSIER_SQL_PATH = path.resolve(__dirname, '../../../data/warehouse/init/07_dossier_rh.sql');
const OLTP_SQL_PATH = path.resolve(__dirname, '../../../data/warehouse/init/05_oltp_schema.sql');

async function applySqlFile(sqlPath, tableCheck) {
  const { rows } = await query(`
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = $1
  `, [tableCheck]);
  if (rows.length > 0) return;

  if (!fs.existsSync(sqlPath)) return;

  const sql = fs.readFileSync(sqlPath, 'utf8');
  const statements = sql
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith('\\connect'));

  for (const stmt of statements) {
    await query(stmt);
  }
}

async function applyOltpBaseSchema() {
  await applySqlFile(OLTP_SQL_PATH, 'employees');
}

async function ensureDossierRhColumns() {
  const { rows } = await query(`
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'employees' AND column_name = 'dossier_status'
  `);
  if (rows.length > 0) return;
  await query(`
    ALTER TABLE employees
      ADD COLUMN IF NOT EXISTS dossier_status VARCHAR(20) NOT NULL DEFAULT 'EN_COURS'
      CHECK (dossier_status IN ('EN_COURS', 'COMPLET', 'SORTI'))
  `);
}

async function applyDossierRhSchema() {
  await ensureDossierRhColumns();
  await applySqlFile(DOSSIER_SQL_PATH, 'employee_dossier_files');
}

async function applyAuthSchema() {
  const { rows } = await query(`
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'app_users'
  `);
  if (rows.length > 0) return;

  await query(`
    CREATE TABLE IF NOT EXISTS app_users (
      id              SERIAL PRIMARY KEY,
      email           VARCHAR(255) UNIQUE NOT NULL,
      password_hash   VARCHAR(255) NOT NULL,
      role            VARCHAR(20) NOT NULL
        CHECK (role IN ('RH_ADMIN', 'MANAGER', 'READONLY')),
      active          BOOLEAN NOT NULL DEFAULT TRUE,
      created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await query('CREATE INDEX IF NOT EXISTS idx_app_users_email ON app_users (email)');
}

function buildConnectionConfig() {
  if (process.env.OLTP_DATABASE_URL) {
    return { connectionString: process.env.OLTP_DATABASE_URL };
  }
  return {
    host: process.env.OLTP_HOST || 'localhost',
    port: Number(process.env.OLTP_PORT || 5433),
    user: process.env.OLTP_USER || 'rh_dwh',
    password: process.env.OLTP_PASSWORD || 'rh_dwh_dev',
    database: process.env.OLTP_DB || 'rh_oltp',
  };
}

let pool = null;

export async function initDatabase() {
  if (pool) return pool;
  pool = new Pool(buildConnectionConfig());
  const client = await pool.connect();
  client.release();
  return pool;
}

export function getPool() {
  if (!pool) throw new Error('Database not initialized. Call initDatabase() first.');
  return pool;
}

export async function query(text, params) {
  return getPool().query(text, params);
}

export async function withTransaction(fn) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function applyImportReviewSchema() {
  const { rows } = await query(`
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'import_jobs'
  `);
  if (rows.length > 0) return;

  await query(`
    CREATE TABLE IF NOT EXISTS import_jobs (
      id              SERIAL PRIMARY KEY,
      source          VARCHAR(50) NOT NULL DEFAULT 'UNC',
      status          VARCHAR(30) NOT NULL DEFAULT 'RUNNING',
      dry_run         BOOLEAN NOT NULL DEFAULT FALSE,
      root_path       TEXT,
      stats           JSONB NOT NULL DEFAULT '{}',
      warnings        JSONB NOT NULL DEFAULT '[]',
      created_by      INTEGER REFERENCES app_users(id),
      created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS import_job_files (
      id              SERIAL PRIMARY KEY,
      job_id          INTEGER NOT NULL REFERENCES import_jobs(id) ON DELETE CASCADE,
      employee_id     INTEGER REFERENCES employees(id) ON DELETE SET NULL,
      folder_name     VARCHAR(255),
      category_key    VARCHAR(80),
      filename        VARCHAR(255),
      file_path       TEXT,
      ocr_text        TEXT,
      ocr_method      VARCHAR(50),
      ocr_status      VARCHAR(30) NOT NULL DEFAULT 'PENDING',
      created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS import_suggestions (
      id              SERIAL PRIMARY KEY,
      job_id          INTEGER NOT NULL REFERENCES import_jobs(id) ON DELETE CASCADE,
      employee_id     INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
      field_path      VARCHAR(200) NOT NULL,
      suggested_value TEXT,
      current_value   TEXT,
      confidence      VARCHAR(20),
      source_file     VARCHAR(255),
      reason          TEXT,
      status          VARCHAR(20) NOT NULL DEFAULT 'PENDING',
      created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS import_reviews (
      id              SERIAL PRIMARY KEY,
      suggestion_id   INTEGER NOT NULL REFERENCES import_suggestions(id) ON DELETE CASCADE,
      decision        VARCHAR(20) NOT NULL CHECK (decision IN ('ACCEPTED', 'REJECTED', 'EDITED')),
      final_value     TEXT,
      reviewed_by     INTEGER REFERENCES app_users(id),
      reviewed_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await query('CREATE INDEX IF NOT EXISTS idx_import_job_files_job ON import_job_files (job_id)');
  await query('CREATE INDEX IF NOT EXISTS idx_import_suggestions_job ON import_suggestions (job_id, employee_id)');
}

async function applyImportJobFilesColumns() {
  await query('ALTER TABLE import_job_files ADD COLUMN IF NOT EXISTS ocr_error TEXT');
  await query('ALTER TABLE import_job_files ADD COLUMN IF NOT EXISTS extracted_meta JSONB');
  await query('ALTER TABLE import_job_files ADD COLUMN IF NOT EXISTS date_delivrance DATE');
  await query('ALTER TABLE import_job_files ADD COLUMN IF NOT EXISTS date_expiration DATE');
}

async function ensureEmployeeContactMigrations() {
  await query('ALTER TABLE employees ADD COLUMN IF NOT EXISTS email VARCHAR(255)');
  await query('ALTER TABLE employees ADD COLUMN IF NOT EXISTS telephone VARCHAR(30)');

  await query(`
    UPDATE employees
    SET email = 'employee-' || id || '@a3s.local'
    WHERE email IS NULL OR trim(email) = ''
  `);

  await query(`
    UPDATE employees e
    SET telephone = '0000000000'
    WHERE (telephone IS NULL OR trim(telephone) = '')
      AND EXISTS (SELECT 1 FROM titulaires t WHERE t.employee_id = e.id)
  `);
}

async function ensureTitulaireSchemaMigrations() {
  await query(`
    ALTER TABLE titulaires
      ADD COLUMN IF NOT EXISTS type_piece_identite VARCHAR(50) NOT NULL DEFAULT 'TITRE_SEJOUR'
  `);

  const categoryInserts = [
    ['CNI', "Carte nationale d'identité", 'conformite', true, 'IdCard', 'CNI', 155],
    ['PASSEPORT', 'Passeport', 'admin', true, 'BookOpen', 'PASSEPORT', 157],
  ];
  for (const row of categoryInserts) {
    await query(
      `INSERT INTO ref_dossier_categories
        (category_key, label, category_group, has_expiry_alert, icon, maps_to_doc_key, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (category_key) DO NOTHING`,
      row,
    );
  }

  await query(`
    UPDATE ref_dossier_categories
    SET label = 'Titre de séjour', category_group = 'admin'
    WHERE category_key = 'AUTORISATION_TRAVAIL'
  `);
  await query(`
    UPDATE ref_dossier_categories
    SET category_group = 'admin'
    WHERE category_key = 'PASSEPORT'
  `);
}

async function ensureWorkflowDeadlineColumn() {
  await query(`
    ALTER TABLE workflow_steps
      ADD COLUMN IF NOT EXISTS deadline_started_at TIMESTAMPTZ
  `);
}

export async function initSchema() {
  await applyOltpBaseSchema();
  await applyDossierRhSchema();
  await applyAuthSchema();
  await applyImportReviewSchema();
  await applyImportJobFilesColumns();
  await ensureTitulaireSchemaMigrations();
  await ensureEmployeeContactMigrations();
  await ensureWorkflowDeadlineColumn();
  await ensurePortalUserMigrations();
}

async function ensurePortalUserMigrations() {
  await query(`
    ALTER TABLE app_users
      ADD COLUMN IF NOT EXISTS employee_id INTEGER REFERENCES employees(id) ON DELETE CASCADE
  `);
  await query(`
    ALTER TABLE app_users
      ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE
  `);
  await query(`
    ALTER TABLE app_users DROP CONSTRAINT IF EXISTS app_users_role_check
  `);
  await query(`
    ALTER TABLE app_users ADD CONSTRAINT app_users_role_check
      CHECK (role IN ('RH_ADMIN', 'MANAGER', 'READONLY', 'TITULAIRE'))
  `);
  await query(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_app_users_employee
      ON app_users (employee_id) WHERE employee_id IS NOT NULL
  `);
}
