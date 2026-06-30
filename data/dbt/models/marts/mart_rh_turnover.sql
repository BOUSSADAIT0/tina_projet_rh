-- KPI : turnover (départs / effectif)
WITH departures AS (
    SELECT
        EXTRACT(YEAR FROM termination_date)::INTEGER AS year_number,
        EXTRACT(MONTH FROM termination_date)::INTEGER AS month_number,
        COUNT(*) AS departures_count
    FROM {{ ref('dim_employee_current') }}
    WHERE termination_date IS NOT NULL
    GROUP BY 1, 2
),
headcount AS (
    SELECT
        EXTRACT(YEAR FROM hire_date)::INTEGER AS year_number,
        COUNT(*) AS total_employees
    FROM {{ ref('dim_employee_current') }}
    WHERE status IN ('ACTIVE', 'TERMINATED')
    GROUP BY 1
)
SELECT
    COALESCE(d.year_number, h.year_number) AS year_number,
    COALESCE(d.month_number, 1) AS month_number,
    COALESCE(d.departures_count, 0) AS departures_count,
    COALESCE(h.total_employees, 1) AS avg_headcount,
    ROUND(
        COALESCE(d.departures_count, 0)::NUMERIC / NULLIF(h.total_employees, 0) * 100,
        2
    ) AS turnover_rate_pct
FROM departures d
FULL OUTER JOIN headcount h ON d.year_number = h.year_number
