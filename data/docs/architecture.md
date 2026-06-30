# Architecture Data Warehouse RH

## Vue d'ensemble

Plateforme data **greenfield** en parallèle de l'application opérationnelle (React + Express + PostgreSQL + MinIO).

```mermaid
flowchart TB
  subgraph oltp [OLTP_PostgreSQL_rh_oltp]
    App[App_web_JWT]
    PgOltp[(rh_oltp)]
    MinIO[(MinIO_documents)]
    App --> PgOltp
    App --> MinIO
  end

  subgraph ingest [Ingestion]
    API["GET /api/export/employees"]
    Airflow[Airflow_DAGs]
  end

  subgraph lake [Data_Lake]
    Bronze[lake/bronze]
    Silver[lake/silver]
  end

  subgraph dwh [Data_Warehouse_PostgreSQL]
    Raw[raw]
    Staging[staging_dbt]
    Core[core_star_schema]
    Marts[marts_KPI]
  end

  subgraph out [Consommation]
    Dashboard[Dashboard_RH]
    Metabase[Metabase_BI]
  end

  PgOltp --> Airflow
  Airflow --> Bronze --> Silver
  Airflow --> Raw
  Raw --> Staging --> Core --> Marts
  Marts --> Dashboard
  Marts --> Metabase
```

## Couches

| Couche | Technologie | Rôle |
|--------|-------------|------|
| OLTP | PostgreSQL `rh_oltp` | Données opérationnelles + auth |
| Documents | MinIO (S3) ou disque local | PDF, images, dossiers RH |
| Ingestion | Airflow + export API | Batch quotidien |
| Data Lake | `data/lake/` JSON | Snapshots bruts immuables |
| Raw | PostgreSQL `raw` | Landing structurée |
| Staging | dbt views | Nettoyage, normalisation |
| Core | dbt tables | Star schema, SCD2 |
| Marts | dbt tables | KPI RH (`tag:oltp` réels, `tag:demo` fictifs) |

## Authentification applicative

- JWT Bearer (`JWT_SECRET`) — rôles `RH_ADMIN`, `MANAGER`, `READONLY`
- Table `app_users` dans `rh_oltp`
- Export DWH : clé API séparée (`EXPORT_API_KEY`)

## Démarrage rapide

```bash
# 1. Configurer backend/.env (OLTP_*, JWT_SECRET, STORAGE_BACKEND)
npm run dev

# 2. Plateforme data
cd data && docker compose up -d

# 3. Airflow UI : http://localhost:8080 (admin / admin)
#    Déclencher DAG ingest_oltp

# 4. PostgreSQL : localhost:5433 — rh_dwh / rh_dwh_dev
#    Bases : rh_oltp (OLTP), rh_warehouse (DWH)

# 5. MinIO : http://localhost:9001 (rh_minio_dev / rh_minio_dev_secret)
```

## dbt — marts OLTP vs démo

Par défaut, exécuter uniquement les marts alimentés par l'OLTP réel :

```bash
cd data/dbt
dbt run --select tag:oltp --profiles-dir .
dbt test --select tag:oltp --profiles-dir .
```

Les marts paie / turnover / absentéisme sont tagués `demo` et nécessitent `dbt seed` + `DWH_INCLUDE_DEMO=true` côté backend pour s'afficher dans le dashboard.

## Import UNC

Script `backend/src/scripts/importUncDossiers.js` — copie les dossiers individuels du partage réseau vers MinIO et `employee_dossier_files`.
