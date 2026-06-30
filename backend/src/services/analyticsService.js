import pg from 'pg';
import { query } from '../db/database.js';
import { computeStats } from './titulaireService.js';
import { computeDossierRhStats } from './dossierRhService.js';

const { Pool } = pg;

let dwhPool = null;

function getDwhPool() {
  if (!process.env.DWH_DATABASE_URL) return null;
  if (!dwhPool) {
    dwhPool = new Pool({ connectionString: process.env.DWH_DATABASE_URL });
  }
  return dwhPool;
}

async function fetchHeadcountFromOltp() {
  const { rows } = await query(`
    SELECT
      COUNT(*)::int AS total,
      COUNT(*) FILTER (
        WHERE COALESCE(ws.done, false) = false
      )::int AS demarches,
      COUNT(*) FILTER (
        WHERE COALESCE(ws.done, false) = true
      )::int AS titulaires
    FROM employees e
    LEFT JOIN workflow_steps ws
      ON ws.employee_id = e.id AND ws.step_key = 'TITRE_SEJOUR'
    WHERE e.status != 'TERMINATED'
  `);
  return rows[0] || { total: 0, demarches: 0, titulaires: 0 };
}

async function fetchDwhKpis() {
  const pool = getDwhPool();
  if (!pool) return { available: false, demoOnly: true };

  const includeDemo = process.env.DWH_INCLUDE_DEMO === 'true';

  try {
    const client = await pool.connect();
    try {
      const headcountRes = await client.query(`
        SELECT headcount, active_count, in_progress_count
        FROM marts.mart_rh_headcount
        WHERE year_number = EXTRACT(YEAR FROM CURRENT_DATE)::int
          AND month_number = EXTRACT(MONTH FROM CURRENT_DATE)::int
        LIMIT 1
      `);

      let payroll = null;
      let turnover = null;
      if (includeDemo) {
        const payrollRes = await client.query(`
          SELECT total_payroll_cost, employees_paid
          FROM marts.mart_rh_payroll
          WHERE year_number = EXTRACT(YEAR FROM CURRENT_DATE)::int
            AND month_number = EXTRACT(MONTH FROM CURRENT_DATE)::int
          LIMIT 1
        `);
        const turnoverRes = await client.query(`
          SELECT turnover_rate_pct
          FROM marts.mart_rh_turnover
          WHERE year_number = EXTRACT(YEAR FROM CURRENT_DATE)::int
          LIMIT 1
        `);
        payroll = payrollRes.rows[0] || null;
        turnover = turnoverRes.rows[0] || null;
      }

      let dossierCompleteness = null;
      try {
        const dossierRes = await client.query(`
          SELECT AVG(completeness_pct) AS avg_completeness_pct,
                 COUNT(*) FILTER (WHERE completeness_pct < 50) AS dossiers_incomplets
          FROM marts.mart_rh_dossier_completeness
        `);
        dossierCompleteness = dossierRes.rows[0] || null;
      } catch {
        dossierCompleteness = null;
      }

      return {
        available: true,
        demoOnly: !includeDemo,
        headcount: headcountRes.rows[0] || null,
        payroll,
        turnover,
        dossierCompleteness,
      };
    } finally {
      client.release();
    }
  } catch {
    return { available: false, demoOnly: true };
  }
}

export async function getAnalyticsOverview() {
  const [headcount, titulaires, dossierRh, dwh] = await Promise.all([
    fetchHeadcountFromOltp(),
    computeStats(),
    computeDossierRhStats().catch(() => ({
      dossiersEnCours: 0,
      visitesMedicalesExpirees: 0,
      habilitationsManquantes: 0,
      contratsManquants: 0,
      tauxCompletudeMoyen: 0,
    })),
    fetchDwhKpis(),
  ]);

  const alertesCritiques =
    (titulaires.titresExpires || 0) +
    (titulaires.documentsExpires || 0) +
    (dossierRh.visitesMedicalesExpirees || 0);

  return {
    headcount,
    titulaires,
    dossierRh,
    alertesCritiques,
    dwh,
  };
}
