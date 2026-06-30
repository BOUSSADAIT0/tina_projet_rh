-- Vue anonymisée pour rôle AI_ASSISTANT (RGPD)
SELECT
    employee_key,
    encode(sha256(employee_id::TEXT::BYTEA), 'hex') AS employee_hash,
    CASE
        WHEN birth_date IS NULL THEN 'UNKNOWN'
        WHEN EXTRACT(YEAR FROM AGE(birth_date)) < 30 THEN '18-29'
        WHEN EXTRACT(YEAR FROM AGE(birth_date)) < 40 THEN '30-39'
        WHEN EXTRACT(YEAR FROM AGE(birth_date)) < 50 THEN '40-49'
        ELSE '50+'
    END AS age_range,
    nationality,
    department_key,
    job_key,
    status,
    hire_date,
    EXTRACT(YEAR FROM AGE(COALESCE(termination_date, CURRENT_DATE), hire_date)) * 12
        + EXTRACT(MONTH FROM AGE(COALESCE(termination_date, CURRENT_DATE), hire_date)) AS tenure_months
FROM {{ ref('dim_employee_current') }}
