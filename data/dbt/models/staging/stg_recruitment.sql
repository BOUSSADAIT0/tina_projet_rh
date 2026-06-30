SELECT
    candidate_id,
    job_id,
    application_date::DATE,
    hiring_date::DATE,
    status
FROM {{ ref('seed_recruitment') }}
