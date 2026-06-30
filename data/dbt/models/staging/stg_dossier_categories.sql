WITH latest AS (
    SELECT MAX(ingest_date) AS ingest_date FROM {{ source('raw', 'oltp_dossier_categories') }}
)
SELECT
    c.category_key,
    c.label,
    c.category_group,
    c.has_expiry_alert,
    c.icon,
    c.maps_to_doc_key,
    c.sort_order,
    c.ingest_date
FROM {{ source('raw', 'oltp_dossier_categories') }} c
INNER JOIN latest l ON c.ingest_date = l.ingest_date
