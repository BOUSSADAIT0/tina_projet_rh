-- Employés depuis miroir relationnel OLTP (prioritaire) ou snapshot JSON (fallback)
WITH latest_oltp AS (
    SELECT MAX(ingest_date) AS ingest_date FROM raw.oltp_employees
),
from_oltp AS (
    SELECT
        e.id AS employee_id,
        e.prenom AS first_name,
        e.nom AS last_name,
        e.date_naissance AS birth_date,
        e.gender,
        e.nationalite AS nationality,
        COALESCE(e.hire_date, e.ingest_date) AS hire_date,
        e.termination_date,
        e.poste AS job_title_raw,
        e.job_id,
        e.department_id,
        e.status,
        e.etape_courante AS current_step,
        e.dossier_status,
        e.ingest_date AS snapshot_date
    FROM raw.oltp_employees e
    INNER JOIN latest_oltp l ON e.ingest_date = l.ingest_date
),
from_json AS (
    SELECT
        (emp->>'id')::INTEGER AS employee_id,
        emp->>'prenom' AS first_name,
        emp->>'nom' AS last_name,
        NULLIF(emp->>'dateNaissance', '')::DATE AS birth_date,
        NULL::VARCHAR AS gender,
        emp->>'nationalite' AS nationality,
        NULLIF(emp->'titulaire'->>'dateEmbauche', '')::DATE AS hire_date,
        NULL::DATE AS termination_date,
        emp->>'poste' AS job_title_raw,
        NULL::VARCHAR AS job_id,
        NULL::VARCHAR AS department_id,
        CASE
            WHEN emp->'titulaire' IS NOT NULL THEN 'ACTIVE'
            WHEN emp->'etapes'->'TITRE_SEJOUR'->>'done' = 'true' THEN 'ACTIVE'
            ELSE 'IN_PROGRESS'
        END AS status,
        emp->>'etapeCourante' AS current_step,
        NULL::VARCHAR AS dossier_status,
        l.ingest_date AS snapshot_date,
        emp->'etapes' AS etapes_json,
        emp->'titulaire' AS titulaire_json
    FROM (
        SELECT payload, ingest_date
        FROM raw.employees_snapshot
        ORDER BY ingest_date DESC, created_at DESC
        LIMIT 1
    ) l,
    LATERAL jsonb_array_elements(l.payload->'employees') AS emp
    WHERE NOT EXISTS (SELECT 1 FROM latest_oltp WHERE ingest_date IS NOT NULL)
)
SELECT
    employee_id, first_name, last_name, birth_date, gender, nationality,
    hire_date, termination_date, job_title_raw, job_id, department_id,
    status, current_step, dossier_status, snapshot_date,
    NULL::JSONB AS etapes_json,
    NULL::JSONB AS titulaire_json
FROM from_oltp
UNION ALL
SELECT
    employee_id, first_name, last_name, birth_date, gender, nationality,
    hire_date, termination_date, job_title_raw, job_id, department_id,
    status, current_step, dossier_status, snapshot_date, etapes_json, titulaire_json
FROM from_json
