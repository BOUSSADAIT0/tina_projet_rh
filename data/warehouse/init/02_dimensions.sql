\connect rh_warehouse

-- ============================================================
-- DIM_DATE — calendrier 2020-2035
-- ============================================================
CREATE TABLE IF NOT EXISTS core.dim_date (
    date_key        INTEGER PRIMARY KEY,
    full_date       DATE NOT NULL UNIQUE,
    day_of_month    SMALLINT NOT NULL,
    day_of_week     SMALLINT NOT NULL,
    day_name        VARCHAR(10) NOT NULL,
    week_of_year    SMALLINT NOT NULL,
    month_number    SMALLINT NOT NULL,
    month_name      VARCHAR(15) NOT NULL,
    quarter         SMALLINT NOT NULL,
    year_number     SMALLINT NOT NULL,
    is_weekend      BOOLEAN NOT NULL DEFAULT FALSE,
    is_holiday      BOOLEAN NOT NULL DEFAULT FALSE
);

INSERT INTO core.dim_date (
    date_key, full_date, day_of_month, day_of_week, day_name,
    week_of_year, month_number, month_name, quarter, year_number, is_weekend
)
SELECT
    TO_CHAR(d, 'YYYYMMDD')::INTEGER,
    d::DATE,
    EXTRACT(DAY FROM d)::SMALLINT,
    EXTRACT(DOW FROM d)::SMALLINT,
    TO_CHAR(d, 'Dy'),
    EXTRACT(WEEK FROM d)::SMALLINT,
    EXTRACT(MONTH FROM d)::SMALLINT,
    TO_CHAR(d, 'Month'),
    EXTRACT(QUARTER FROM d)::SMALLINT,
    EXTRACT(YEAR FROM d)::SMALLINT,
    EXTRACT(DOW FROM d) IN (0, 6)
FROM generate_series('2020-01-01'::DATE, '2035-12-31'::DATE, '1 day'::INTERVAL) AS d
ON CONFLICT (date_key) DO NOTHING;

-- ============================================================
-- DIM_LOCATION
-- ============================================================
CREATE TABLE IF NOT EXISTS core.dim_location (
    location_key    SERIAL PRIMARY KEY,
    location_id     VARCHAR(50) NOT NULL UNIQUE,
    country         VARCHAR(100) NOT NULL,
    city            VARCHAR(100),
    site            VARCHAR(150),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO core.dim_location (location_id, country, city, site) VALUES
    ('LOC_PARIS', 'France', 'Paris', 'Siège'),
    ('LOC_LYON', 'France', 'Lyon', 'Agence Rhône'),
    ('LOC_MARSEILLE', 'France', 'Marseille', 'Chantier Sud'),
    ('LOC_LILLE', 'France', 'Lille', 'Chantier Nord'),
    ('LOC_UNKNOWN', 'France', '—', 'Non renseigné')
ON CONFLICT (location_id) DO NOTHING;

-- ============================================================
-- DIM_DEPARTMENT — SCD Type 2
-- ============================================================
CREATE TABLE IF NOT EXISTS core.dim_department (
    department_key          SERIAL PRIMARY KEY,
    department_id           VARCHAR(50) NOT NULL,
    department_name         VARCHAR(150) NOT NULL,
    location_key            INTEGER REFERENCES core.dim_location(location_key),
    cost_center             VARCHAR(50),
    effective_start_date    DATE NOT NULL,
    effective_end_date      DATE NOT NULL DEFAULT '9999-12-31',
    current_flag            BOOLEAN NOT NULL DEFAULT TRUE,
    row_hash                VARCHAR(64),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dim_department_bk ON core.dim_department (department_id, current_flag);

INSERT INTO core.dim_department (department_id, department_name, location_key, cost_center, effective_start_date, effective_end_date, current_flag) VALUES
    ('DEPT_RH', 'Ressources Humaines', 1, 'CC100', '2020-01-01', '9999-12-31', TRUE),
    ('DEPT_BTP', 'Chantiers BTP', 3, 'CC200', '2020-01-01', '9999-12-31', TRUE),
    ('DEPT_FIN', 'Finance', 1, 'CC300', '2020-01-01', '9999-12-31', TRUE),
    ('DEPT_IT', 'Informatique', 1, 'CC400', '2020-01-01', '9999-12-31', TRUE),
    ('DEPT_COM', 'Commercial', 2, 'CC500', '2020-01-01', '9999-12-31', TRUE);

-- ============================================================
-- DIM_JOB
-- ============================================================
CREATE TABLE IF NOT EXISTS core.dim_job (
    job_key         SERIAL PRIMARY KEY,
    job_id          VARCHAR(50) NOT NULL UNIQUE,
    job_title       VARCHAR(150) NOT NULL,
    job_family      VARCHAR(100),
    job_level       VARCHAR(50),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO core.dim_job (job_id, job_title, job_family, job_level) VALUES
    ('JOB_CHEF_CHANTIER', 'Chef de chantier', 'Opérations', 'Cadre'),
    ('JOB_ASSISTANT', 'Assistante', 'Support', 'Employé'),
    ('JOB_DEV', 'Développeur', 'IT', 'Cadre'),
    ('JOB_COMPTABLE', 'Comptable', 'Finance', 'Employé'),
    ('JOB_RH', 'Chargé RH', 'RH', 'Cadre'),
    ('JOB_OUVRIER', 'Ouvrier BTP', 'Opérations', 'Ouvrier'),
    ('JOB_UNKNOWN', '—', 'Autre', '—')
ON CONFLICT (job_id) DO NOTHING;

-- DIM_EMPLOYEE : géré par dbt (snapshots SCD2) — pas de table vide ici
-- ============================================================
-- DIM_TRAINING
-- ============================================================
CREATE TABLE IF NOT EXISTS core.dim_training (
    training_key        SERIAL PRIMARY KEY,
    training_id         VARCHAR(50) NOT NULL UNIQUE,
    training_name       VARCHAR(200) NOT NULL,
    training_category   VARCHAR(100),
    provider            VARCHAR(150),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO core.dim_training (training_id, training_name, training_category, provider) VALUES
    ('TRN_SECU', 'Sécurité chantier', 'Sécurité', 'OPPBTP'),
    ('TRN_LEAD', 'Management d''équipe', 'Management', 'CEGOS'),
    ('TRN_EXCEL', 'Excel avancé', 'Bureautique', 'Interne'),
    ('TRN_LANG', 'Français professionnel', 'Langues', 'AFPA'),
    ('TRN_BTP', 'Habilitation électrique', 'Technique', 'APAVE')
ON CONFLICT (training_id) DO NOTHING;

-- ============================================================
-- DIM_CANDIDATE
-- ============================================================
CREATE TABLE IF NOT EXISTS core.dim_candidate (
    candidate_key       SERIAL PRIMARY KEY,
    candidate_id        VARCHAR(50) NOT NULL UNIQUE,
    first_name          VARCHAR(100) NOT NULL,
    last_name           VARCHAR(100) NOT NULL,
    email               VARCHAR(200),
    source_channel      VARCHAR(100),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO core.dim_candidate (candidate_id, first_name, last_name, email, source_channel) VALUES
    ('CAND_001', 'Karim', 'Benali', 'k.benali@email.com', 'LinkedIn'),
    ('CAND_002', 'Sophie', 'Martin', 's.martin@email.com', 'Cooptation'),
    ('CAND_003', 'Ahmed', 'Diallo', 'a.diallo@email.com', 'France Travail'),
    ('CAND_004', 'Julie', 'Petit', 'j.petit@email.com', 'Site carrière'),
    ('CAND_005', 'Mohamed', 'Kaci', 'm.kaci@email.com', 'Agence')
ON CONFLICT (candidate_id) DO NOTHING;
