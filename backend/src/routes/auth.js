import { Router } from 'express';
import { login, findUserById } from '../services/authService.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

function userResponse(row) {
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    employeeId: row.employee_id ?? null,
    mustChangePassword: Boolean(row.must_change_password),
  };
}

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email et mot de passe requis' });
    }
    const result = await login(email, password);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await findUserById(req.user.id);
    if (!user?.active) return res.status(401).json({ error: 'Utilisateur inactif' });
    res.json(userResponse(user));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export { router as authRouter };
