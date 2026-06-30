-- KPI : absentéisme
SELECT
    d.year_number,
    d.month_number,
    SUM(a.absence_days) AS total_absence_days,
    SUM(a.worked_hours) / 7.0 AS total_worked_days_equiv,
    ROUND(
        SUM(a.absence_days) / NULLIF(SUM(a.worked_hours) / 7.0 + SUM(a.absence_days), 0) * 100,
        2
    ) AS absenteeism_rate_pct,
    SUM(a.overtime_hours) AS total_overtime_hours,
    SUM(a.telework_days) AS total_telework_days
FROM {{ ref('fact_employee_activity') }} a
INNER JOIN {{ source('core', 'dim_date') }} d ON d.date_key = a.date_key
GROUP BY d.year_number, d.month_number
ORDER BY d.year_number, d.month_number
