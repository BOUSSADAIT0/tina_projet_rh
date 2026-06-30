-- Dimension employé SCD2 (depuis snapshot dbt)
SELECT
    ROW_NUMBER() OVER (ORDER BY employee_id, dbt_valid_from) AS employee_key,
    employee_id,
    first_name,
    last_name,
    birth_date,
    gender,
    nationality,
    hire_date,
    termination_date,
    job_key,
    department_key,
    NULL::INTEGER AS manager_key,
    status,
    dbt_valid_from::DATE AS effective_start_date,
    COALESCE(dbt_valid_to::DATE, {{ var('scd_end_date') }}::DATE) AS effective_end_date,
    (dbt_valid_to IS NULL) AS current_flag,
  {{ scd2_hash(['employee_id', 'first_name', 'last_name', 'nationality', 'status', 'job_key', 'department_key']) }} AS row_hash,
    'postgresql' AS source_system,
    dbt_valid_from AS created_at,
    COALESCE(dbt_valid_to, dbt_valid_from) AS updated_at
FROM {{ ref('employee_scd2') }}
