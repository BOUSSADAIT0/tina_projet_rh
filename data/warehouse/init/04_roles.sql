\connect rh_warehouse

-- Rôles RBAC Data Warehouse RH
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'role_admin_rh') THEN
        CREATE ROLE role_admin_rh;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'role_manager') THEN
        CREATE ROLE role_manager;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'role_employee') THEN
        CREATE ROLE role_employee;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'role_data_analyst') THEN
        CREATE ROLE role_data_analyst;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'role_ai_assistant') THEN
        CREATE ROLE role_ai_assistant;
    END IF;
END
$$;

-- Admin RH : lecture/écriture complète
GRANT USAGE ON SCHEMA raw, staging, core, marts, audit TO role_admin_rh;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA raw, staging, core, marts, audit TO role_admin_rh;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA raw, staging, core, marts, audit TO role_admin_rh;

-- Data analyst : lecture staging + core + marts
GRANT USAGE ON SCHEMA staging, core, marts TO role_data_analyst;
GRANT SELECT ON ALL TABLES IN SCHEMA staging, core, marts TO role_data_analyst;

-- Manager : lecture marts uniquement
GRANT USAGE ON SCHEMA marts TO role_manager;
GRANT SELECT ON ALL TABLES IN SCHEMA marts TO role_manager;

-- AI assistant : marts + vue anonymisée (créée par dbt)
GRANT USAGE ON SCHEMA marts TO role_ai_assistant;
GRANT SELECT ON ALL TABLES IN SCHEMA marts TO role_ai_assistant;

-- Employee : pas d'accès DWH
REVOKE ALL ON SCHEMA raw, staging, core, marts FROM role_employee;

-- Utilisateur technique dbt/airflow
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'rh_dbt') THEN
        CREATE ROLE rh_dbt LOGIN PASSWORD 'rh_dbt_dev';
    END IF;
END
$$;

GRANT role_admin_rh TO rh_dbt;
GRANT rh_dbt TO rh_dwh;

ALTER DEFAULT PRIVILEGES IN SCHEMA raw GRANT ALL ON TABLES TO role_admin_rh;
ALTER DEFAULT PRIVILEGES IN SCHEMA staging GRANT ALL ON TABLES TO role_admin_rh;
ALTER DEFAULT PRIVILEGES IN SCHEMA core GRANT ALL ON TABLES TO role_admin_rh;
ALTER DEFAULT PRIVILEGES IN SCHEMA marts GRANT SELECT ON TABLES TO role_manager, role_data_analyst, role_ai_assistant;
