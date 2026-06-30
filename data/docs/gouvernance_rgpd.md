# Gouvernance et conformité RGPD

## Rôles RBAC PostgreSQL

| Rôle | Périmètre | Cas d'usage |
|------|-----------|-------------|
| `role_admin_rh` | raw, staging, core, marts, audit — RW | Administration data RH |
| `role_data_analyst` | staging, core, marts — lecture | Analystes, dbt |
| `role_manager` | marts — lecture | Managers (filtres département futurs) |
| `role_ai_assistant` | marts + `employee_anonymized` | Assistant IA RH |
| `role_employee` | Aucun accès DWH | Salariés (self-service via app) |

Définis dans [`warehouse/init/04_roles.sql`](../warehouse/init/04_roles.sql).

## Données sensibles

| Catégorie | Colonnes | Traitement |
|-----------|----------|------------|
| Identité | nom, prénom, date naissance | Accès restreint analystes |
| Paie | salary_amount, bonus | Schéma core/marts, pas d'export libre |
| NIR (futur) | — | Chiffrement colonne prévu phase 2 |

## Anonymisation (IA)

Vue `marts.employee_anonymized` :
- Hash SHA-256 de `employee_id` (pas de nom)
- Tranche d'âge (pas de date de naissance exacte)
- Ancienneté en mois
- Département et statut conservés pour analytics agrégés

## Audit

Table `audit.access_log` :
- Horodatage, rôle, objet consulté, action, IP
- À alimenter via trigger ou middleware BI en phase 2

## Rétention

| Zone | Politique |
|------|-----------|
| bronze (lake) | 7 ans — snapshots immuables |
| raw.employees_snapshot | 3 ans rolling |
| core / marts | Données courantes + historique SCD2 |
| Logs audit | 2 ans |

## Export API

- Endpoint `GET /api/export/employees` protégé par `EXPORT_API_KEY`
- Header `X-API-Key` obligatoire
- Lecture seule, pas de données paie (paie = seeds séparés)

## Conformité

- Minimisation : seules les données nécessaires au DWH
- Séparation OLTP/OLAP : MongoDB opérationnel, Postgres analytique
- Droit à l'effacement : procédure de purge employee_id cross-schémas (phase 2)
