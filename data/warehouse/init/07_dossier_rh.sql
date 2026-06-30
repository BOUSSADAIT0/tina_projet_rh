\connect rh_oltp

-- ============================================================
-- OLTP v3 — dossier RH A3S (multi-fichiers par catégorie)
-- ============================================================

ALTER TABLE employees
  ADD COLUMN IF NOT EXISTS dossier_status VARCHAR(20) NOT NULL DEFAULT 'EN_COURS'
    CHECK (dossier_status IN ('EN_COURS', 'COMPLET', 'SORTI'));

ALTER TABLE titulaires
  ADD COLUMN IF NOT EXISTS type_piece_identite VARCHAR(50) NOT NULL DEFAULT 'TITRE_SEJOUR';

CREATE TABLE IF NOT EXISTS ref_dossier_categories (
    category_key        VARCHAR(80) PRIMARY KEY,
    label               VARCHAR(150) NOT NULL,
    category_group      VARCHAR(50) NOT NULL,
    has_expiry_alert    BOOLEAN NOT NULL DEFAULT FALSE,
    icon                VARCHAR(50),
    maps_to_doc_key     VARCHAR(100),
    sort_order          INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS employee_dossier_files (
    id                  SERIAL PRIMARY KEY,
    employee_id         INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    category_key        VARCHAR(80) NOT NULL REFERENCES ref_dossier_categories(category_key),
    filename            VARCHAR(255) NOT NULL,
    date_delivrance     DATE,
    date_expiration     DATE,
    uploaded_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (employee_id, category_key, filename)
);

CREATE INDEX IF NOT EXISTS idx_dossier_files_employee ON employee_dossier_files (employee_id);
CREATE INDEX IF NOT EXISTS idx_dossier_files_category ON employee_dossier_files (category_key);

INSERT INTO ref_dossier_categories (category_key, label, category_group, has_expiry_alert, icon, maps_to_doc_key, sort_order) VALUES
    ('VISITE_MEDICALE', 'Visite médicale', 'sante', true, 'Heart', NULL, 10),
    ('HABILITATION', 'Habilitation', 'formation', true, 'Shield', NULL, 20),
    ('MALADIE_AT', 'Maladie / AT', 'sante', false, 'FileCheck', NULL, 30),
    ('CONTRAT', 'Contrat', 'contrat', true, 'FileText', NULL, 40),
    ('CV', 'CV', 'admin', false, 'BookOpen', NULL, 50),
    ('RIB', 'RIB', 'admin', false, 'CreditCard', NULL, 60),
    ('AUTORISATION_TRAVAIL', 'Titre de séjour', 'admin', true, 'IdCard', 'TITRE_SEJOUR', 65),
    ('PASSEPORT', 'Passeport', 'admin', true, 'BookOpen', 'PASSEPORT', 67),
    ('PRO_BTP_CIBTP', 'Pro BTP / CIBTP', 'conformite', true, 'Shield', 'ASSURANCE_BTP', 70),
    ('ATTESTATION', 'Attestations', 'admin', false, 'FileCheck', NULL, 80),
    ('CORRESPONDANCES', 'Correspondances', 'correspondance', false, 'Mail', NULL, 90),
    ('FORMATIONS', 'Formations', 'formation', true, 'GraduationCap', NULL, 100),
    ('SANCTIONS', 'Sanctions', 'admin', false, 'AlertTriangle', NULL, 110),
    ('BULLETINS', 'Bulletins de salaire', 'admin', false, 'Banknote', NULL, 120),
    ('CARTE_BTP', 'Carte BTP', 'conformite', true, 'HardHat', 'CARTE_BTP', 130),
    ('CPAM', 'CPAM', 'conformite', false, 'Heart', 'CARTE_VITALE', 140),
    ('CNI', 'Carte nationale d''identité', 'conformite', true, 'IdCard', 'CNI', 155),
    ('DOCUMENTS_ADMINISTRATIFS', 'Documents administratifs', 'admin', false, 'FolderOpen', NULL, 160)
ON CONFLICT (category_key) DO NOTHING;

GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO rh_dwh;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO rh_dwh;
