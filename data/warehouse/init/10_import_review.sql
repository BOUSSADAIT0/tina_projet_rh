\connect rh_oltp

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
);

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
    ocr_error       TEXT,
    extracted_meta  JSONB,
    date_delivrance DATE,
    date_expiration DATE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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
);

CREATE TABLE IF NOT EXISTS import_reviews (
    id              SERIAL PRIMARY KEY,
    suggestion_id   INTEGER NOT NULL REFERENCES import_suggestions(id) ON DELETE CASCADE,
    decision        VARCHAR(20) NOT NULL CHECK (decision IN ('ACCEPTED', 'REJECTED', 'EDITED')),
    final_value     TEXT,
    reviewed_by     INTEGER REFERENCES app_users(id),
    reviewed_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_import_job_files_job ON import_job_files (job_id);
CREATE INDEX IF NOT EXISTS idx_import_job_files_employee ON import_job_files (job_id, employee_id);
CREATE INDEX IF NOT EXISTS idx_import_suggestions_job ON import_suggestions (job_id, employee_id);
CREATE INDEX IF NOT EXISTS idx_import_suggestions_status ON import_suggestions (job_id, status);

GRANT ALL PRIVILEGES ON TABLE import_jobs TO rh_dwh;
GRANT ALL PRIVILEGES ON TABLE import_job_files TO rh_dwh;
GRANT ALL PRIVILEGES ON TABLE import_suggestions TO rh_dwh;
GRANT ALL PRIVILEGES ON TABLE import_reviews TO rh_dwh;
GRANT ALL PRIVILEGES ON SEQUENCE import_jobs_id_seq TO rh_dwh;
GRANT ALL PRIVILEGES ON SEQUENCE import_job_files_id_seq TO rh_dwh;
GRANT ALL PRIVILEGES ON SEQUENCE import_suggestions_id_seq TO rh_dwh;
GRANT ALL PRIVILEGES ON SEQUENCE import_reviews_id_seq TO rh_dwh;
