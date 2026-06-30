SELECT
    employee_id::INTEGER,
    activity_date::DATE,
    absence_days::NUMERIC,
    worked_hours::NUMERIC,
    overtime_hours::NUMERIC,
    telework_days::NUMERIC
FROM {{ ref('seed_employee_activity') }}
