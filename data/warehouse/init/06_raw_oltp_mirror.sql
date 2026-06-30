\connect rh_warehouse

-- Miroir relationnel OLTP dans raw (alimenté par Airflow)
CREATE TABLE IF NOT EXISTS raw.oltp_employees (
    id                  INTEGER NOT NULL,
    nom                 VARCHAR(100),
    prenom              VARCHAR(100),
    poste               VARCHAR(150),
    job_id              VARCHAR(50),
    department_id       VARCHAR(50),
    nationalite         VARCHAR(100),
    date_naissance      DATE,
    gender              VARCHAR(20),
    status              VARCHAR(20),
    etape_courante      VARCHAR(50),
    hire_date           DATE,
    termination_date    DATE,
    dossier_status      VARCHAR(20),
    created_at          TIMESTAMPTZ,
    updated_at          TIMESTAMPTZ,
    ingest_date         DATE NOT NULL,
    PRIMARY KEY (id, ingest_date)
);

CREATE TABLE IF NOT EXISTS raw.oltp_workflow_steps (
    employee_id         INTEGER NOT NULL,
    step_key            VARCHAR(50) NOT NULL,
    done                BOOLEAN,
    done_at             TIMESTAMPTZ,
    commentaire         TEXT,
    lien                TEXT,
    ingest_date         DATE NOT NULL,
    PRIMARY KEY (employee_id, step_key, ingest_date)
);

CREATE TABLE IF NOT EXISTS raw.oltp_titulaire_documents (
    employee_id         INTEGER NOT NULL,
    doc_key             VARCHAR(100) NOT NULL,
    label               VARCHAR(150),
    doc_numero          VARCHAR(100),
    doc_type            VARCHAR(100),
    date_delivrance     DATE,
    date_expiration     DATE,
    fichier             VARCHAR(255),
    is_custom           BOOLEAN,
    ingest_date         DATE NOT NULL,
    PRIMARY KEY (employee_id, doc_key, ingest_date)
);

CREATE INDEX IF NOT EXISTS idx_raw_oltp_emp_ingest ON raw.oltp_employees (ingest_date DESC);
