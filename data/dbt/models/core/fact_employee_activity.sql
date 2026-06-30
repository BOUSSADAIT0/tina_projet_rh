SELECT
    TO_CHAR(a.activity_date, 'YYYYMMDD')::INTEGER AS date_key,
    ec.employee_key,
    a.absence_days,
    a.worked_hours,
    a.overtime_hours,
    a.telework_days
FROM {{ ref('stg_employee_activity') }} a
INNER JOIN {{ ref('dim_employee_current') }} ec ON ec.employee_id = a.employee_id
