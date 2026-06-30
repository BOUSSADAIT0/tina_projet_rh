-- KPI métier : immigration et conformité documentaire
SELECT
    w.step_key,
    w.step_label,
    COUNT(*) AS total_records,
    COUNT(*) FILTER (WHERE w.is_done) AS completed_count,
    ROUND(AVG(w.days_in_step) FILTER (WHERE w.is_done), 1) AS avg_days_to_complete,
    COUNT(*) FILTER (WHERE w.is_relance_step AND NOT w.is_done) AS pending_relances
FROM {{ ref('fact_immigration_workflow') }} w
GROUP BY w.step_key, w.step_label
ORDER BY MIN(w.date_key)
