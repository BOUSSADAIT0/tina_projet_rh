import { verifyToken } from '../services/authService.js';

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Authentification requise' });
  }
  try {
    const payload = verifyToken(token);
    req.user = {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
      employeeId: payload.employeeId ?? null,
    };
    next();
  } catch {
    return res.status(401).json({ error: 'Token invalide ou expiré' });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentification requise' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Accès refusé' });
    }
    next();
  };
}

/** Bloque READONLY RH sur écritures ; titulaires autorisés */
export function requireWrite(req, res, next) {
  if (req.user?.role === 'READONLY') {
    return res.status(403).json({ error: 'Lecture seule — modification interdite' });
  }
  next();
}

export function requireAdmin(req, res, next) {
  return requireRole('RH_ADMIN')(req, res, next);
}
