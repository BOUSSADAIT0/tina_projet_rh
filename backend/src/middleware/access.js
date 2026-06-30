const RH_STAFF_ROLES = ['RH_ADMIN', 'MANAGER', 'READONLY'];

export function isRhStaff(user) {
  return RH_STAFF_ROLES.includes(user?.role);
}

export function isTitulaire(user) {
  return user?.role === 'TITULAIRE';
}

export function requireRhStaff(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentification requise' });
  }
  if (!isRhStaff(req.user)) {
    return res.status(403).json({ error: 'Accès réservé au personnel RH' });
  }
  return next();
}

export function requireTitulaire(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentification requise' });
  }
  if (!isTitulaire(req.user) || !req.user.employeeId) {
    return res.status(403).json({ error: 'Accès réservé aux titulaires' });
  }
  return next();
}

export function requireSelfEmployee(param = 'id') {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentification requise' });
    }
    if (isRhStaff(req.user)) return next();
    if (isTitulaire(req.user)) {
      const targetId = Number(req.params[param]);
      if (targetId === Number(req.user.employeeId)) return next();
      return res.status(403).json({ error: 'Accès refusé' });
    }
    return res.status(403).json({ error: 'Accès refusé' });
  };
}

export function assertCanAccessEmployee(user, employeeId) {
  if (!user) return false;
  if (isRhStaff(user)) return true;
  if (isTitulaire(user)) return Number(user.employeeId) === Number(employeeId);
  return false;
}
