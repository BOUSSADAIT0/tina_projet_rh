\connect rh_oltp

CREATE TABLE IF NOT EXISTS app_users (
    id              SERIAL PRIMARY KEY,
    email           VARCHAR(255) UNIQUE NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,
    role            VARCHAR(20) NOT NULL
        CHECK (role IN ('RH_ADMIN', 'MANAGER', 'READONLY', 'TITULAIRE')),
    employee_id     INTEGER REFERENCES employees(id) ON DELETE CASCADE,
    must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    active          BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_app_users_email ON app_users (email);
CREATE UNIQUE INDEX IF NOT EXISTS idx_app_users_employee
    ON app_users (employee_id) WHERE employee_id IS NOT NULL;

GRANT ALL PRIVILEGES ON TABLE app_users TO rh_dwh;
GRANT ALL PRIVILEGES ON SEQUENCE app_users_id_seq TO rh_dwh;
