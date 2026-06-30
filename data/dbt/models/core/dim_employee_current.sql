{{ config(materialized='view') }}

SELECT
    de.employee_key,
    de.employee_id,
    de.first_name,
    de.last_name,
    de.birth_date,
    de.gender,
    de.nationality,
    de.hire_date,
    de.termination_date,
    de.job_key,
    de.department_key,
    de.manager_key,
    de.status,
    de.effective_start_date,
    de.effective_end_date,
    de.current_flag
FROM {{ ref('dim_employee') }} de
WHERE de.current_flag = TRUE
