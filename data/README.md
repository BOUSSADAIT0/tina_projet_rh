# Plateforme Data RH — Data Lake + Data Warehouse

> **Note** : la stack complète (app + data) est dans le [`docker-compose.yml`](../docker-compose.yml) à la racine (`npm run docker:up`).

Architecture greenfield : PostgreSQL (star schema) + dbt + Airflow.

## Prérequis

- Docker Desktop
- Node.js 20+ (app opérationnelle)
- App backend connectée à PostgreSQL `rh_oltp`

## Démarrage

```bash
# Terminal 1 — PostgreSQL
npm run data:up

# Terminal 2 — app (backend/.env : variables OLTP_*)
npm run dev

# Terminal 3 — plateforme data (Airflow)
cd data && docker compose up -d airflow-webserver airflow-scheduler

# Export manuel vers le lake (optionnel)
npm run data:export

# Airflow : http://localhost:8080 (admin / admin)
# Déclencher le DAG ingest_oltp
```

## Structure

```
data/
  docker-compose.yml    # Postgres, Airflow, Metabase
  lake/                 # Data Lake (bronze/silver)
  warehouse/init/       # DDL star schema + RBAC
  dbt/                  # Transformations staging → marts
  airflow/dags/         # Pipelines ingestion + dbt
  docs/                 # Documentation architecture
  scripts/              # Export manuel
```

## Documentation

- [Architecture](docs/architecture.md)
- [Star Schema](docs/star_schema.md)
- [Gouvernance RGPD](docs/gouvernance_rgpd.md)
- [Catalogue KPI](docs/kpi_catalog.md)

## dbt local (sans Airflow)

```bash
cd data/dbt
pip install dbt-postgres
export DWH_HOST=localhost DWH_PORT=5433

# Marts OLTP réels (recommandé — sans seeds démo paie/turnover)
dbt run --select tag:oltp --profiles-dir .
dbt test --select tag:oltp --profiles-dir .

# Pipeline complet incluant KPI démo (seeds fictifs)
dbt seed --profiles-dir .
dbt run --profiles-dir .
dbt test --profiles-dir .
```

Les modèles sont tagués :
- `tag:oltp` — headcount, immigration, conformité documents, complétude dossier RH
- `tag:demo` — paie, turnover, absentéisme (données seeds fictives)
