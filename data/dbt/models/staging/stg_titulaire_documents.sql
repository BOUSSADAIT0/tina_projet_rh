SELECT
    e.employee_id,
    doc->>'key' AS document_key,
    COALESCE(doc->>'label', doc->>'key') AS document_label,
    NULLIF(doc->>'dateDelivrance', '')::DATE AS date_delivrance,
    NULLIF(doc->>'dateExpiration', '')::DATE AS date_expiration,
    COALESCE(doc->>'fichier', '') <> '' AS has_file,
    doc->>'status' AS status,
    (doc->>'daysRemaining')::INTEGER AS days_remaining,
    e.snapshot_date
FROM {{ ref('stg_employees') }} e,
LATERAL jsonb_array_elements(
    CASE
        WHEN e.titulaire_json IS NOT NULL AND e.titulaire_json->'documents' IS NOT NULL
        THEN e.titulaire_json->'documents'
        ELSE '[]'::JSONB
    END
) AS doc
