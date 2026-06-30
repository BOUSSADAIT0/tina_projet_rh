SELECT
    department_id,
    department_name,
    location_id,
    cost_center
FROM {{ ref('seed_departments') }}
