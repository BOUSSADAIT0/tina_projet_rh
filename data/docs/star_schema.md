# Modèle Star Schema — Data Warehouse RH

## Schémas PostgreSQL

- `raw` — snapshots JSON (Airflow)
- `staging` — vues dbt `stg_*`
- `core` — dimensions et faits
- `marts` — agrégats KPI
- `audit` — logs d'accès
- `features` — feature store ML (phase 2)

## Diagramme entité-relation

```mermaid
erDiagram
    DIM_DATE ||--o{ FACT_IMMIGRATION_WORKFLOW : date_key
    DIM_DATE ||--o{ FACT_PAYROLL : date_key
    DIM_DATE ||--o{ FACT_EMPLOYEE_ACTIVITY : date_key
    DIM_EMPLOYEE ||--o{ FACT_IMMIGRATION_WORKFLOW : employee_key
    DIM_EMPLOYEE ||--o{ FACT_DOCUMENT_COMPLIANCE : employee_key
    DIM_EMPLOYEE ||--o{ FACT_PAYROLL : employee_key
    DIM_EMPLOYEE ||--o{ FACT_EMPLOYEE_ACTIVITY : employee_key
    DIM_EMPLOYEE ||--o{ FACT_TRAINING : employee_key
    DIM_JOB ||--o{ DIM_EMPLOYEE : job_key
    DIM_DEPARTMENT ||--o{ DIM_EMPLOYEE : department_key
    DIM_TRAINING ||--o{ FACT_TRAINING : training_key
    DIM_CANDIDATE ||--o{ FACT_RECRUITMENT : candidate_key
    DIM_JOB ||--o{ FACT_RECRUITMENT : job_key
```

## Dimensions

### dim_employee (SCD Type 2)

| Colonne | Description |
|---------|-------------|
| employee_key | Clé surrogate PK |
| employee_id | ID métier (MongoDB) |
| first_name, last_name | Identité |
| birth_date, gender, nationality | Démographie |
| hire_date, termination_date | Carrière |
| job_key, department_key, manager_key | Organisation |
| status | ACTIVE, IN_PROGRESS, TERMINATED |
| effective_start_date / effective_end_date | Historique SCD2 |
| current_flag | Version courante |
| row_hash | Détection changements |

**Exemple SCD2** — changement de département :

| employee_id | department | effective_start | effective_end | current_flag |
|-------------|------------|-----------------|---------------|--------------|
| 1 | Finance | 2020-01-01 | 2024-06-30 | false |
| 1 | IT | 2024-07-01 | 9999-12-31 | true |

### Autres dimensions

- `dim_department` — départements (SCD2 ready)
- `dim_job` — postes, familles, niveaux
- `dim_location` — sites géographiques
- `dim_date` — calendrier 2020–2035
- `dim_training` — catalogue formations
- `dim_candidate` — candidats recrutement

## Tables de faits

| Table | Granularité | Mesures |
|-------|-------------|---------|
| fact_immigration_workflow | employé × étape × snapshot | is_done, days_in_step, relances |
| fact_document_compliance | employé × document × snapshot | status, days_remaining |
| fact_employee_activity | employé × mois | absence_days, worked_hours, overtime |
| fact_payroll | employé × période paie | salary, bonus, benefits |
| fact_recruitment | candidat × poste | duration_days, status |
| fact_training | employé × formation | hours, cost, completion |

## Mapping depuis l'app actuelle

| MongoDB | DWH |
|---------|-----|
| employees.id | dim_employee.employee_id |
| prenom, nom | first_name, last_name |
| etapes.* | fact_immigration_workflow |
| titulaire.documents[] | fact_document_compliance |
| titulaire.dateEmbauche | dim_employee.hire_date |

## Fichiers DDL

- [`warehouse/init/02_dimensions.sql`](../warehouse/init/02_dimensions.sql)
- [`warehouse/init/03_facts.sql`](../warehouse/init/03_facts.sql)

## Modèles dbt

- `models/staging/` — extraction snapshot
- `models/core/` — faits et dim_employee_dbt
- `models/marts/` — KPI agrégés
