SELECT
    ws.employee_id,
    TO_CHAR(COALESCE(ws.done_at::DATE, ws.snapshot_date), 'YYYYMMDD')::INTEGER AS date_key,
    ec.employee_key,
    ws.step_key,
    ws.step_label,
    ws.is_done,
    ws.done_at,
    CASE
        WHEN ws.is_done AND ws.done_at IS NOT NULL
        THEN EXTRACT(DAY FROM (ws.done_at - ws.snapshot_date::TIMESTAMPTZ))::INTEGER
        ELSE NULL
    END AS days_in_step,
    ws.is_relance_step,
    ws.comment_text,
    ws.snapshot_date
FROM {{ ref('stg_workflow_steps') }} ws
INNER JOIN {{ ref('dim_employee_current') }} ec ON ec.employee_id = ws.employee_id
