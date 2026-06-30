-- Étapes workflow : miroir OLTP ou JSON
WITH latest_oltp AS (
    SELECT MAX(ingest_date) AS ingest_date FROM raw.oltp_workflow_steps
),
from_oltp AS (
    SELECT
        w.employee_id,
        w.step_key,
        w.done AS is_done,
        w.done_at,
        w.commentaire AS comment_text,
        w.lien,
        w.ingest_date AS snapshot_date,
        e.current_step
    FROM raw.oltp_workflow_steps w
    INNER JOIN latest_oltp l ON w.ingest_date = l.ingest_date
    INNER JOIN {{ ref('stg_employees') }} e ON e.employee_id = w.employee_id
),
from_json AS (
    SELECT
        e.employee_id,
        step_key,
        (step_val->>'done' = 'true') AS is_done,
        NULLIF(step_val->>'doneAt', '')::TIMESTAMPTZ AS done_at,
        step_val->>'commentaire' AS comment_text,
        step_val->>'lien' AS lien,
        e.snapshot_date,
        e.current_step
    FROM {{ ref('stg_employees') }} e,
    LATERAL jsonb_each(e.etapes_json) AS t(step_key, step_val)
    WHERE e.etapes_json IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM latest_oltp WHERE ingest_date IS NOT NULL)
),
combined AS (
    SELECT * FROM from_oltp
    UNION ALL
    SELECT * FROM from_json
)
SELECT
    employee_id,
    step_key,
    CASE step_key
        WHEN 'DOSSIER_OUVERT' THEN 'Dossier ouvert'
        WHEN 'ANNONCE_FT' THEN 'Annonce FT publiée'
        WHEN 'ATF' THEN 'Attestation FT'
        WHEN 'DOSSIER_MINISTERE_AT' THEN 'Dossier ministère AT'
        WHEN 'AT_DEPOSEE' THEN 'AT déposée'
        WHEN 'RELANCE_1' THEN 'Relance 1'
        WHEN 'RELANCE_2' THEN 'Relance 2'
        WHEN 'AT_VALIDEE' THEN 'AT validée'
        WHEN 'VALIDATION_VISA' THEN 'Validation visa'
        WHEN 'VISA_ACCORDE' THEN 'Visa accordé'
        WHEN 'TITRE_SEJOUR' THEN 'Titre de séjour'
        ELSE step_key
    END AS step_label,
    is_done,
    done_at,
    comment_text,
    lien,
    step_key IN ('RELANCE_1', 'RELANCE_2') AS is_relance_step,
    snapshot_date,
    current_step
FROM combined
