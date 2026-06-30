WITH latest AS (
    SELECT MAX(ingest_date) AS ingest_date FROM {{ source('raw', 'oltp_dossier_files') }}
)
SELECT
    f.id AS file_id,
    f.employee_id,
    f.category_key,
    f.filename,
    f.date_delivrance,
    f.date_expiration,
    f.uploaded_at,
    f.ingest_date,
    CASE
        WHEN f.date_expiration IS NOT NULL AND f.date_expiration < CURRENT_DATE THEN 'EXPIRE'
        WHEN f.date_expiration IS NOT NULL AND f.date_expiration <= CURRENT_DATE + INTERVAL '30 days' THEN 'A_RENOUVELER'
        ELSE 'VALIDE'
    END AS expiry_status
FROM {{ source('raw', 'oltp_dossier_files') }} f
INNER JOIN latest l ON f.ingest_date = l.ingest_date
