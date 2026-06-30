\connect rh_warehouse

CREATE TABLE IF NOT EXISTS raw.oltp_dossier_categories (
    category_key        VARCHAR(80),
    label               VARCHAR(150),
    category_group      VARCHAR(50),
    has_expiry_alert    BOOLEAN,
    icon                VARCHAR(50),
    maps_to_doc_key     VARCHAR(100),
    sort_order          INTEGER,
    ingest_date         DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS raw.oltp_dossier_files (
    id                  INTEGER,
    employee_id         INTEGER,
    category_key        VARCHAR(80),
    filename            VARCHAR(255),
    date_delivrance     DATE,
    date_expiration     DATE,
    uploaded_at         TIMESTAMPTZ,
    ingest_date         DATE NOT NULL DEFAULT CURRENT_DATE
);

ALTER TABLE raw.oltp_employees
  ADD COLUMN IF NOT EXISTS dossier_status VARCHAR(20);
