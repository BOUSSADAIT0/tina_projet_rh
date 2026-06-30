SELECT
    TO_CHAR(p.pay_date, 'YYYYMMDD')::INTEGER AS date_key,
    ec.employee_key,
    p.salary_amount,
    p.bonus_amount,
    p.benefits_amount,
    'EUR' AS currency,
    p.pay_period
FROM {{ ref('stg_payroll') }} p
INNER JOIN {{ ref('dim_employee_current') }} ec ON ec.employee_id = p.employee_id
