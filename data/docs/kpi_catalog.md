# Catalogue KPI RH

## Vues marts disponibles

| Vue | KPI | Formule / logique |
|-----|-----|-------------------|
| `marts.mart_rh_headcount` | Effectifs | COUNT employés actifs par mois |
| `marts.mart_rh_turnover` | Turnover | départs / effectif × 100 |
| `marts.mart_rh_absenteeism` | Absentéisme | absence_days / (worked + absence) × 100 |
| `marts.mart_rh_payroll` | Masse salariale | SUM(salary + bonus + benefits) par mois |
| `marts.mart_rh_immigration` | Workflow immigration | délai moyen par étape, relances en attente |
| `marts.mart_rh_document_compliance` | Conformité docs | répartition par statut (MANQUANT, EXPIRE, etc.) |
| `marts.employee_anonymized` | IA / analytics | employés anonymisés |

## Requêtes SQL exemples

### Effectifs actifs

```sql
SELECT SUM(active_count) AS total_actifs
FROM marts.mart_rh_headcount
WHERE year_number = EXTRACT(YEAR FROM CURRENT_DATE);
```

### Turnover annuel

```sql
SELECT year_number, turnover_rate_pct
FROM marts.mart_rh_turnover
ORDER BY year_number DESC;
```

### Absentéisme mensuel

```sql
SELECT year_number, month_number, absenteeism_rate_pct
FROM marts.mart_rh_absenteeism
ORDER BY year_number DESC, month_number DESC;
```

### Masse salariale

```sql
SELECT year_number, month_number, total_payroll_cost
FROM marts.mart_rh_payroll
ORDER BY year_number, month_number;
```

### Évolution effectifs

```sql
SELECT year_number, month_number, headcount, active_count
FROM marts.mart_rh_headcount
ORDER BY year_number, month_number;
```

### KPI immigration — délai moyen par étape

```sql
SELECT step_label, avg_days_to_complete, pending_relances
FROM marts.mart_rh_immigration
WHERE completed_count > 0
ORDER BY avg_days_to_complete DESC;
```

### Taux titres expirés

```sql
SELECT
    ROUND(
        SUM(document_count) FILTER (WHERE status = 'EXPIRE')::NUMERIC
        / NULLIF(SUM(document_count), 0) * 100,
        2
    ) AS pct_expires
FROM marts.mart_rh_document_compliance;
```

## Connexion Metabase

1. `docker compose --profile bi up -d metabase`
2. Ajouter base PostgreSQL : host `dwh-postgres`, port `5432`, db `rh_warehouse`
3. Explorer schéma `marts`

## Rafraîchissement

Les KPI sont recalculés à chaque exécution du DAG `run_dbt` (déclenché après `ingest_mongodb`).
