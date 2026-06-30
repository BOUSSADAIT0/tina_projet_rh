-- KPI : masse salariale mensuelle
SELECT
    d.year_number,
    d.month_number,
    d.month_name,
    COUNT(DISTINCT p.employee_key) AS employees_paid,
    SUM(p.salary_amount) AS total_salary,
    SUM(p.bonus_amount) AS total_bonus,
    SUM(p.benefits_amount) AS total_benefits,
    SUM(p.salary_amount + p.bonus_amount + p.benefits_amount) AS total_payroll_cost
FROM {{ ref('fact_payroll') }} p
INNER JOIN {{ source('core', 'dim_date') }} d ON d.date_key = p.date_key
GROUP BY d.year_number, d.month_number, d.month_name
ORDER BY d.year_number, d.month_number
