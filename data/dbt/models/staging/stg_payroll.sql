SELECT
    employee_id::INTEGER,
    pay_date::DATE,
    salary_amount::NUMERIC,
    bonus_amount::NUMERIC,
    benefits_amount::NUMERIC,
    pay_period
FROM {{ ref('seed_payroll') }}
