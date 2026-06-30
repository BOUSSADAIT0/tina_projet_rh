SELECT
    ec.employee_key,
    t.training_key,
    TO_CHAR(st.training_date, 'YYYYMMDD')::INTEGER AS date_key,
    st.training_hours,
    st.training_cost,
    st.completion_status
FROM {{ ref('stg_training') }} st
INNER JOIN {{ ref('dim_employee_current') }} ec ON ec.employee_id = st.employee_id
INNER JOIN {{ source('core', 'dim_training') }} t ON t.training_id = st.training_id
