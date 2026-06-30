import { Router } from 'express';
import { query } from '../db/database.js';

const router = Router();

router.get('/departments', async (_req, res) => {
  try {
    const { rows } = await query('SELECT id, name, cost_center FROM ref_departments ORDER BY name');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/jobs', async (_req, res) => {
  try {
    const { rows } = await query('SELECT id, title, job_family, job_level FROM ref_jobs ORDER BY title');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export { router as refRouter };
