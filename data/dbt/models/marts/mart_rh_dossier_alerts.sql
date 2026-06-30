SELECT
    f.employee_id,
    f.first_name,
    f.last_name,
    f.category_key,
    f.category_label,
    f.expiry_status,
    f.date_expiration,
    f.filename
FROM {{ ref('fact_dossier_rh') }} f
WHERE f.category_key IN ('VISITE_MEDICALE', 'HABILITATION', 'CONTRAT')
  AND f.expiry_status IN ('EXPIRE', 'A_RENOUVELER')
