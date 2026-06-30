SELECT
    employee_id::INTEGER,
    training_id,
    training_date::DATE,
    training_hours::NUMERIC,
    training_cost::NUMERIC,
    completion_status
FROM {{ ref('seed_training') }}
