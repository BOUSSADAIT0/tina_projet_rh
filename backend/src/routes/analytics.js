import { Router } from 'express';
import { getAnalyticsOverview } from '../services/analyticsService.js';
import { requireRhStaff } from '../middleware/access.js';

const router = Router();

router.use(requireRhStaff);

router.get('/overview', async (_req, res) => {
  try {
    const overview = await getAnalyticsOverview();
    res.json(overview);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export { router as analyticsRouter };
