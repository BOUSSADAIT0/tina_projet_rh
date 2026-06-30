-- KPI : effectifs actifs
SELECT
    d.year_number,
    d.month_number,
    d.month_name,
    COUNT(DISTINCT e.employee_id) AS headcount,
    COUNT(DISTINCT e.employee_id) FILTER (WHERE e.status = 'ACTIVE') AS active_count,
    COUNT(DISTINCT e.employee_id) FILTER (WHERE e.status = 'IN_PROGRESS') AS in_progress_count
FROM {{ ref('dim_employee_current') }} e
CROSS JOIN (
    SELECT DISTINCT year_number, month_number, month_name
    FROM {{ source('core', 'dim_date') }}
    WHERE year_number = EXTRACT(YEAR FROM CURRENT_DATE)
) d
GROUP BY d.year_number, d.month_number, d.month_name
ORDER BY d.year_number, d.month_number
