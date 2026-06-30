SELECT
    f.file_id,
    f.employee_id,
    e.first_name,
    e.last_name,
    f.category_key,
    c.label AS category_label,
    c.category_group,
    c.has_expiry_alert,
    f.filename,
    f.date_delivrance,
    f.date_expiration,
    f.expiry_status,
    f.uploaded_at,
    f.ingest_date
FROM {{ ref('stg_dossier_files') }} f
LEFT JOIN {{ ref('stg_dossier_categories') }} c ON c.category_key = f.category_key
LEFT JOIN {{ ref('stg_employees') }} e ON e.employee_id = f.employee_id
