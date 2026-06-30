\connect rh_oltp

-- ============================================================
-- OLTP v2 — référentiels + employés + workflow + titulaires
-- ============================================================

CREATE TABLE ref_departments (
    id              VARCHAR(50) PRIMARY KEY,
    name            VARCHAR(150) NOT NULL,
    cost_center     VARCHAR(50)
);

CREATE TABLE ref_jobs (
    id              VARCHAR(50) PRIMARY KEY,
    title           VARCHAR(150) NOT NULL,
    job_family      VARCHAR(100),
    job_level       VARCHAR(50)
);

INSERT INTO ref_departments (id, name, cost_center) VALUES
    ('DEPT_RH', 'Ressources Humaines', 'CC100'),
    ('DEPT_BTP', 'Chantiers BTP', 'CC200'),
    ('DEPT_FIN', 'Finance', 'CC300'),
    ('DEPT_IT', 'Informatique', 'CC400'),
    ('DEPT_COM', 'Commercial', 'CC500');

INSERT INTO ref_jobs (id, title, job_family, job_level) VALUES
    ('JOB_CHEF_CHANTIER', 'Chef de chantier', 'Opérations', 'Cadre'),
    ('JOB_ASSISTANT', 'Assistante', 'Support', 'Employé'),
    ('JOB_DEV', 'Développeur', 'IT', 'Cadre'),
    ('JOB_COMPTABLE', 'Comptable', 'Finance', 'Employé'),
    ('JOB_RH', 'Chargé RH', 'RH', 'Cadre'),
    ('JOB_OUVRIER', 'Ouvrier BTP', 'Opérations', 'Ouvrier'),
    ('JOB_UNKNOWN', '—', 'Autre', '—');

CREATE SEQUENCE employees_id_seq START WITH 1;

CREATE TABLE employees (
    id                  INTEGER PRIMARY KEY DEFAULT nextval('employees_id_seq'),
    nom                 VARCHAR(100) NOT NULL DEFAULT 'INCONNU',
    prenom              VARCHAR(100) NOT NULL DEFAULT 'INCONNU',
    poste               VARCHAR(150) NOT NULL DEFAULT '—',
    job_id              VARCHAR(50) REFERENCES ref_jobs(id) DEFAULT 'JOB_UNKNOWN',
    department_id       VARCHAR(50) REFERENCES ref_departments(id) DEFAULT 'DEPT_BTP',
    nationalite         VARCHAR(100) NOT NULL DEFAULT '—',
    email               VARCHAR(255),
    telephone           VARCHAR(30),
    date_naissance      DATE,
    gender              VARCHAR(20),
    status              VARCHAR(20) NOT NULL DEFAULT 'IN_PROGRESS'
        CHECK (status IN ('IN_PROGRESS', 'ACTIVE', 'TERMINATED')),
    etape_courante      VARCHAR(50) NOT NULL DEFAULT 'DOSSIER_OUVERT',
    hire_date           DATE,
    termination_date    DATE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_employees_nom ON employees (nom, prenom);
CREATE INDEX idx_employees_etape ON employees (etape_courante);
CREATE INDEX idx_employees_dept ON employees (department_id);
CREATE INDEX idx_employees_job ON employees (job_id);

CREATE TABLE workflow_steps (
    employee_id         INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    step_key            VARCHAR(50) NOT NULL,
    done                BOOLEAN NOT NULL DEFAULT FALSE,
    done_at             TIMESTAMPTZ,
    commentaire         TEXT NOT NULL DEFAULT '',
    lien                TEXT NOT NULL DEFAULT '',
    deadline_started_at TIMESTAMPTZ,
    PRIMARY KEY (employee_id, step_key),
    CONSTRAINT chk_workflow_step_key CHECK (step_key IN (
        'DOSSIER_OUVERT', 'ANNONCE_FT', 'ATF', 'DOSSIER_MINISTERE_AT', 'AT_DEPOSEE',
        'RELANCE_1', 'RELANCE_2', 'AT_VALIDEE', 'VALIDATION_VISA', 'VISA_ACCORDE', 'TITRE_SEJOUR'
    ))
);

-- Titulaire : pas de colonnes titre_sejour (source = document TITRE_SEJOUR)
CREATE TABLE titulaires (
    employee_id             INTEGER PRIMARY KEY REFERENCES employees(id) ON DELETE CASCADE,
    date_embauche           DATE,
    type_contrat            VARCHAR(50),
    photo                   VARCHAR(255),
    permis_requis           BOOLEAN NOT NULL DEFAULT FALSE,
    type_piece_identite     VARCHAR(50) NOT NULL DEFAULT 'TITRE_SEJOUR',
    initialized_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE titulaire_documents (
    employee_id         INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    doc_key             VARCHAR(100) NOT NULL,
    label               VARCHAR(150),
    doc_numero          VARCHAR(100),
    doc_type            VARCHAR(100),
    date_delivrance     DATE,
    date_expiration     DATE,
    fichier             VARCHAR(255),
    is_custom           BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (employee_id, doc_key)
);

CREATE INDEX idx_titulaire_docs_employee ON titulaire_documents (employee_id);

GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO rh_dwh;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO rh_dwh;
