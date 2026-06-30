SELECT
    td.employee_id,
    TO_CHAR(td.snapshot_date, 'YYYYMMDD')::INTEGER AS date_key,
    ec.employee_key,
    td.document_key,
    td.document_label,
    COALESCE(td.status,
        CASE
            WHEN NOT td.has_file THEN 'MANQUANT'
            WHEN td.date_expiration IS NOT NULL AND td.date_expiration < CURRENT_DATE THEN 'EXPIRE'
            WHEN td.date_expiration IS NOT NULL AND td.date_expiration <= CURRENT_DATE + 40 THEN 'A_RENOUVELER'
            ELSE 'VALIDE'
        END
    ) AS status,
    td.days_remaining,
    td.date_delivrance,
    td.date_expiration,
    td.has_file,
    td.snapshot_date
FROM {{ ref('stg_titulaire_documents') }} td
INNER JOIN {{ ref('dim_employee_current') }} ec ON ec.employee_id = td.employee_id
