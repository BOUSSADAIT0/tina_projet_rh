import { Router } from 'express';
import { exportAllEmployees } from '../services/employeeService.js';

export const exportRouter = Router();

const EXPORT_VERSION = '1.0';

function checkExportApiKey(req, res, next) {
  const expected = process.env.EXPORT_API_KEY;
  if (!expected) {
    return res.status(503).json({
      error: 'Export non configuré',
      hint: 'Définir EXPORT_API_KEY dans les variables d\'environnement',
    });
  }
  const provided = req.headers['x-api-key'] || req.query.api_key;
  if (!provided || provided !== expected) {
    return res.status(401).json({ error: 'Clé API invalide ou manquante' });
  }
  next();
}

exportRouter.get('/employees', checkExportApiKey, async (_req, res) => {
  try {
    const employees = await exportAllEmployees();
    res.json({
      exportVersion: EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      source: 'postgresql',
      employeeCount: employees.length,
      employees,
    });
  } catch (err) {
    console.error('Export employees error:', err);
    res.status(500).json({ error: 'Erreur export employés' });
  }
});
