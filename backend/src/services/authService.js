import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../db/database.js';
import { fetchEmployeeById } from '../db/employeeRepository.js';

const ROLES = ['RH_ADMIN', 'MANAGER', 'READONLY', 'TITULAIRE'];

function getJwtSecret() {
  return process.env.JWT_SECRET || 'dev-jwt-secret-change-me';
}

export function hashPassword(plain) {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

function userToClient(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    employeeId: row.employee_id ?? null,
    mustChangePassword: Boolean(row.must_change_password),
  };
}

export function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
      employeeId: user.employee_id ?? user.employeeId ?? null,
    },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' },
  );
}

export function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}

function generateTemporaryPassword() {
  return crypto.randomBytes(12).toString('base64url').slice(0, 16);
}

export async function findUserByEmail(email) {
  const { rows } = await query(
    `SELECT id, email, password_hash, role, active, employee_id, must_change_password
     FROM app_users WHERE LOWER(email) = LOWER($1)`,
    [email],
  );
  return rows[0] || null;
}

export async function findUserById(id) {
  const { rows } = await query(
    `SELECT id, email, role, active, created_at, employee_id, must_change_password
     FROM app_users WHERE id = $1`,
    [Number(id)],
  );
  return rows[0] || null;
}

export async function findUserByEmployeeId(employeeId) {
  const { rows } = await query(
    `SELECT id, email, role, active, employee_id, must_change_password
     FROM app_users WHERE employee_id = $1 AND role = 'TITULAIRE'`,
    [Number(employeeId)],
  );
  return rows[0] || null;
}

export async function login(email, password) {
  const user = await findUserByEmail(email);
  if (!user || !user.active) {
    return { error: 'Identifiants invalides', status: 401 };
  }
  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) {
    return { error: 'Identifiants invalides', status: 401 };
  }
  const token = signToken(user);
  return {
    token,
    user: userToClient(user),
  };
}

export async function changePassword(userId, currentPassword, newPassword) {
  const user = await findUserById(userId);
  if (!user?.active) return { error: 'Utilisateur introuvable', status: 404 };

  const full = await findUserByEmail(user.email);
  const valid = await verifyPassword(currentPassword, full.password_hash);
  if (!valid) return { error: 'Mot de passe actuel incorrect', status: 400 };

  if (!newPassword || String(newPassword).length < 8) {
    return { error: 'Le nouveau mot de passe doit contenir au moins 8 caractères', status: 400 };
  }

  const passwordHash = await hashPassword(newPassword);
  await query(
    `UPDATE app_users SET password_hash = $2, must_change_password = FALSE WHERE id = $1`,
    [Number(userId), passwordHash],
  );
  return { success: true };
}

export async function provisionTitulairePortalAccount(employeeId) {
  const emp = await fetchEmployeeById(employeeId);
  if (!emp?.titulaire) {
    return { error: 'Titulaire introuvable', status: 404 };
  }

  const email = String(emp.email || '').trim().toLowerCase();
  if (!email) {
    return { error: 'E-mail employé manquant', status: 400 };
  }

  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);

  const existing = await findUserByEmployeeId(employeeId);
  if (existing) {
    await query(
      `UPDATE app_users
       SET email = $2, password_hash = $3, must_change_password = TRUE, active = TRUE, role = 'TITULAIRE'
       WHERE id = $1`,
      [existing.id, email, passwordHash],
    );
    return {
      userId: existing.id,
      email,
      temporaryPassword,
      created: false,
    };
  }

  const conflict = await findUserByEmail(email);
  if (conflict && conflict.role !== 'TITULAIRE') {
    return { error: 'E-mail déjà utilisé par un compte RH', status: 409 };
  }

  if (conflict) {
    await query(
      `UPDATE app_users
       SET employee_id = $2, password_hash = $3, must_change_password = TRUE, active = TRUE, role = 'TITULAIRE'
       WHERE id = $1`,
      [conflict.id, Number(employeeId), passwordHash],
    );
    return {
      userId: conflict.id,
      email,
      temporaryPassword,
      created: false,
    };
  }

  const { rows } = await query(
    `INSERT INTO app_users (email, password_hash, role, employee_id, must_change_password)
     VALUES ($1, $2, 'TITULAIRE', $3, TRUE)
     RETURNING id`,
    [email, passwordHash, Number(employeeId)],
  );

  return {
    userId: rows[0].id,
    email,
    temporaryPassword,
    created: true,
  };
}

export async function regenerateTitulairePassword(employeeId) {
  return provisionTitulairePortalAccount(employeeId);
}

export async function getPortalAccountStatus(employeeId) {
  const user = await findUserByEmployeeId(employeeId);
  if (!user) {
    return { hasAccount: false, email: null, mustChangePassword: false };
  }
  return {
    hasAccount: true,
    email: user.email,
    mustChangePassword: Boolean(user.must_change_password),
  };
}

export async function syncTitulaireUserEmail(employeeId, email) {
  await query(
    `UPDATE app_users SET email = $2 WHERE employee_id = $1 AND role = 'TITULAIRE'`,
    [Number(employeeId), String(email).trim().toLowerCase()],
  );
}

export async function ensureAdminUser() {
  const email = process.env.ADMIN_EMAIL || 'admin@a3s.local';
  const password = process.env.ADMIN_PASSWORD || 'admin123';
  const existing = await findUserByEmail(email);
  if (existing) return existing;

  const passwordHash = await hashPassword(password);
  const { rows } = await query(
    `INSERT INTO app_users (email, password_hash, role)
     VALUES ($1, $2, 'RH_ADMIN')
     RETURNING id, email, role`,
    [email, passwordHash],
  );
  console.log(`Admin user created: ${email}`);
  return rows[0];
}

export { ROLES };
