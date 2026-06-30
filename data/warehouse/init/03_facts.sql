\connect rh_warehouse

-- ============================================================
-- RAW — landing tables (Airflow)
-- ============================================================
CREATE TABLE IF NOT EXISTS raw.employees_snapshot (
    snapshot_id         BIGSERIAL PRIMARY KEY,
    ingest_date         DATE NOT NULL,
    exported_at         TIMESTAMPTZ,
    export_version      VARCHAR(20),
    employee_count      INTEGER,
    payload             JSONB NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_raw_employees_ingest ON raw.employees_snapshot (ingest_date DESC);

-- ============================================================
-- FACT tables (core — alimentées par dbt, structure initiale)
-- ============================================================

CREATE TABLE IF NOT EXISTS core.fact_immigration_workflow (
    workflow_fact_key   BIGSERIAL PRIMARY KEY,
    date_key            INTEGER REFERENCES core.dim_date(date_key),
    employee_key        INTEGER,
    step_key            VARCHAR(50) NOT NULL,
    step_label          VARCHAR(150),
    is_done             BOOLEAN NOT NULL DEFAULT FALSE,
    done_at             TIMESTAMPTZ,
    days_in_step        INTEGER,
    is_relance_step     BOOLEAN NOT NULL DEFAULT FALSE,
    comment_text        TEXT,
    snapshot_date       DATE NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS core.fact_document_compliance (
    compliance_fact_key BIGSERIAL PRIMARY KEY,
    date_key            INTEGER REFERENCES core.dim_date(date_key),
    employee_key        INTEGER,
    document_key        VARCHAR(50) NOT NULL,
    document_label      VARCHAR(150),
    status              VARCHAR(30) NOT NULL,
    days_remaining      INTEGER,
    date_delivrance     DATE,
    date_expiration     DATE,
    has_file            BOOLEAN NOT NULL DEFAULT FALSE,
    snapshot_date       DATE NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS core.fact_employee_activity (
    activity_fact_key   BIGSERIAL PRIMARY KEY,
    date_key            INTEGER REFERENCES core.dim_date(date_key),
    employee_key        INTEGER,
    absence_days        NUMERIC(5,2) NOT NULL DEFAULT 0,
    worked_hours        NUMERIC(6,2) NOT NULL DEFAULT 0,
    overtime_hours      NUMERIC(6,2) NOT NULL DEFAULT 0,
    telework_days       NUMERIC(5,2) NOT NULL DEFAULT 0,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS core.fact_payroll (
    payroll_fact_key    BIGSERIAL PRIMARY KEY,
    date_key            INTEGER REFERENCES core.dim_date(date_key),
    employee_key        INTEGER,
    salary_amount       NUMERIC(12,2) NOT NULL DEFAULT 0,
    bonus_amount        NUMERIC(12,2) NOT NULL DEFAULT 0,
    benefits_amount     NUMERIC(12,2) NOT NULL DEFAULT 0,
    currency            VARCHAR(3) NOT NULL DEFAULT 'EUR',
    pay_period          VARCHAR(20),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS core.fact_recruitment (
    recruitment_fact_key    BIGSERIAL PRIMARY KEY,
    candidate_key           INTEGER REFERENCES core.dim_candidate(candidate_key),
    job_key                 INTEGER REFERENCES core.dim_job(job_key),
    application_date_key    INTEGER REFERENCES core.dim_date(date_key),
    hiring_date_key         INTEGER REFERENCES core.dim_date(date_key),
    recruitment_duration_days INTEGER,
    status                  VARCHAR(50),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS core.fact_training (
    training_fact_key   BIGSERIAL PRIMARY KEY,
    employee_key        INTEGER,
    training_key        INTEGER REFERENCES core.dim_training(training_key),
    date_key            INTEGER REFERENCES core.dim_date(date_key),
    training_hours      NUMERIC(6,2) NOT NULL DEFAULT 0,
    training_cost       NUMERIC(10,2) NOT NULL DEFAULT 0,
    completion_status   VARCHAR(30) NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- AUDIT
-- ============================================================
CREATE TABLE IF NOT EXISTS audit.access_log (
    log_id          BIGSERIAL PRIMARY KEY,
    accessed_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    role_name       VARCHAR(100),
    user_identifier VARCHAR(200),
    schema_name     VARCHAR(100),
    object_name     VARCHAR(200),
    action          VARCHAR(50),
    client_ip       INET,
    metadata        JSONB
);

-- ============================================================
-- FEATURES (phase 2 — structure préparée)
-- ============================================================
CREATE TABLE IF NOT EXISTS features.employee_turnover_risk (
    feature_id          SERIAL PRIMARY KEY,
    employee_key        INTEGER,
    snapshot_date       DATE NOT NULL,
    tenure_months       INTEGER,
    absence_rate        NUMERIC(5,4),
    department_turnover NUMERIC(5,4),
    risk_score          NUMERIC(5,4),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
