WITH category_count AS (
    SELECT COUNT(*)::NUMERIC AS total_categories FROM {{ ref('stg_dossier_categories') }}
),
per_employee AS (
    SELECT
        e.employee_id,
        e.first_name,
        e.last_name,
        COALESCE(e.dossier_status, 'EN_COURS') AS dossier_status,
        COUNT(DISTINCT f.category_key) AS categories_with_files,
        cc.total_categories
    FROM {{ ref('stg_employees') }} e
    CROSS JOIN category_count cc
    LEFT JOIN {{ ref('stg_dossier_files') }} f ON f.employee_id = e.employee_id
    WHERE e.status != 'TERMINATED'
    GROUP BY e.employee_id, e.first_name, e.last_name, e.dossier_status, cc.total_categories
)
SELECT
    employee_id,
    first_name,
    last_name,
    dossier_status,
    categories_with_files,
    total_categories,
    ROUND((categories_with_files / NULLIF(total_categories, 0)) * 100, 1) AS completeness_pct
FROM per_employee
