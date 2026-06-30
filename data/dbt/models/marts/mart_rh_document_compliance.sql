-- KPI : conformité documents titulaires
SELECT
    status,
    COUNT(*) AS document_count,
    COUNT(DISTINCT employee_key) AS affected_employees,
    ROUND(COUNT(*)::NUMERIC / NULLIF(SUM(COUNT(*)) OVER (), 0) * 100, 2) AS pct_of_total
FROM {{ ref('fact_document_compliance') }}
GROUP BY status
ORDER BY document_count DESC
