-- Schémas Data Warehouse RH
\connect rh_warehouse

CREATE SCHEMA IF NOT EXISTS raw;
CREATE SCHEMA IF NOT EXISTS staging;
CREATE SCHEMA IF NOT EXISTS core;
CREATE SCHEMA IF NOT EXISTS marts;
CREATE SCHEMA IF NOT EXISTS audit;
CREATE SCHEMA IF NOT EXISTS features;

COMMENT ON SCHEMA raw IS 'Landing zone — snapshots bruts (Airflow)';
COMMENT ON SCHEMA staging IS 'Données nettoyées — alimenté par dbt';
COMMENT ON SCHEMA core IS 'Star schema — dimensions et faits';
COMMENT ON SCHEMA marts IS 'Agrégats BI et vues KPI';
COMMENT ON SCHEMA audit IS 'Traçabilité accès et conformité RGPD';
COMMENT ON SCHEMA features IS 'Feature store ML/IA (phase 2)';
