SELECT
    c.candidate_key,
    j.job_key,
    TO_CHAR(r.application_date, 'YYYYMMDD')::INTEGER AS application_date_key,
    TO_CHAR(r.hiring_date, 'YYYYMMDD')::INTEGER AS hiring_date_key,
    (r.hiring_date - r.application_date) AS recruitment_duration_days,
    r.status
FROM {{ ref('stg_recruitment') }} r
INNER JOIN {{ source('core', 'dim_candidate') }} c ON c.candidate_id = r.candidate_id
INNER JOIN {{ source('core', 'dim_job') }} j ON j.job_id = r.job_id
