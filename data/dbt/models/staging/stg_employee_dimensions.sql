-- Dimensions employé pour snapshot SCD2
WITH from_staging AS (
    SELECT
        e.employee_id,
        e.first_name,
        e.last_name,
        e.birth_date,
        e.gender,
        e.nationality,
        e.hire_date,
        e.termination_date,
        e.status,
        e.job_id,
        e.department_id,
        e.snapshot_date
    FROM {{ ref('stg_employees') }} e
),
from_seeds AS (
    SELECT
        s.employee_id::INTEGER,
        s.first_name,
        s.last_name,
        s.birth_date::DATE,
        s.gender,
        s.nationality,
        s.hire_date::DATE,
        NULLIF(s.termination_date, '')::DATE,
        s.status,
        s.job_id,
        s.department_id,
        CURRENT_DATE AS snapshot_date
    FROM {{ ref('seed_employees_extended') }} s
    WHERE NOT EXISTS (SELECT 1 FROM from_staging fs WHERE fs.employee_id = s.employee_id::INTEGER)
),
combined AS (
    SELECT * FROM from_staging
    UNION ALL
    SELECT * FROM from_seeds
)
SELECT
    c.employee_id,
    c.first_name,
    c.last_name,
    c.birth_date,
    c.gender,
    c.nationality,
    c.hire_date,
    c.termination_date,
    c.status,
    c.job_id,
    c.department_id,
    COALESCE(j.job_key, (SELECT job_key FROM {{ source('core', 'dim_job') }} WHERE job_id = 'JOB_UNKNOWN')) AS job_key,
    COALESCE(d.department_key, (
        SELECT department_key FROM {{ source('core', 'dim_department') }}
        WHERE department_id = 'DEPT_BTP' AND current_flag LIMIT 1
    )) AS department_key,
    c.snapshot_date
FROM combined c
LEFT JOIN {{ source('core', 'dim_job') }} j ON j.job_id = c.job_id
LEFT JOIN {{ source('core', 'dim_department') }} d
    ON d.department_id = c.department_id AND d.current_flag = TRUE
