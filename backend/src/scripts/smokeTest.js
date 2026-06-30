/**
 * Tests smoke API — nécessite backend + PostgreSQL rh_oltp
 * Usage: node backend/src/scripts/smokeTest.js
 */
import { initDatabase, initSchema } from '../db/database.js';
import {
  createEmployee,
  getEmployeeById,
  listEmployees,
  updateEtape,
  setEtapeCourante,
  deleteEmployee,
} from '../services/employeeService.js';
import { login, ensureAdminUser, verifyToken } from '../services/authService.js';

let passed = 0;
let failed = 0;

function ok(label) {
  passed += 1;
  console.log(`  OK  ${label}`);
}

function fail(label, err) {
  failed += 1;
  console.error(`  FAIL ${label}:`, err?.message || err);
}

async function main() {
  console.log('Smoke tests RH API (PostgreSQL OLTP)\n');

  await initDatabase();
  await initSchema();
  await ensureAdminUser();

  try {
    const auth = await login(
      process.env.ADMIN_EMAIL || 'admin@a3s.local',
      process.env.ADMIN_PASSWORD || 'admin123',
    );
    if (auth.token) ok('login JWT');
    else fail('login JWT', auth.error);

    const payload = verifyToken(auth.token);
    if (payload.role === 'RH_ADMIN') ok('verifyToken role');
    else fail('verifyToken role', payload.role);
  } catch (e) {
    fail('auth JWT', e);
  }

  let emp;
  try {
    emp = await createEmployee({
      nom: 'Test',
      prenom: 'Smoke',
      poste: 'Assistante',
      nationalite: 'Française',
      dateNaissance: '1990-01-15',
      hireDate: '2024-03-01',
      departmentId: 'DEPT_BTP',
      dossierStatus: 'EN_COURS',
    });
    if (emp?.id && emp.etapes?.DOSSIER_OUVERT) ok('createEmployee');
    else fail('createEmployee', 'invalid response');
  } catch (e) {
    fail('createEmployee', e);
    process.exit(1);
  }

  try {
    const found = await getEmployeeById(emp.id);
    if (found?.nom === 'Test') ok('getEmployeeById');
    else fail('getEmployeeById', 'not found');
  } catch (e) {
    fail('getEmployeeById', e);
  }

  try {
    const list = await listEmployees('smoke', 'demarches');
    if (list.some((e) => e.id === emp.id)) ok('listEmployees search');
    else fail('listEmployees search', 'not in list');
  } catch (e) {
    fail('listEmployees search', e);
  }

  try {
    const r = await updateEtape(emp.id, 'DOSSIER_OUVERT', { done: true, commentaire: 'Test OK' });
    if (r.data?.etapes?.DOSSIER_OUVERT?.done) ok('updateEtape');
    else fail('updateEtape', r.error || 'not done');
  } catch (e) {
    fail('updateEtape', e);
  }

  try {
    const r = await setEtapeCourante(emp.id, 'ANNONCE_FT');
    if (r.data?.etapeCourante === 'ANNONCE_FT') ok('setEtapeCourante');
    else fail('setEtapeCourante', r.error);
  } catch (e) {
    fail('setEtapeCourante', e);
  }

  try {
    const deleted = await deleteEmployee(emp.id);
    if (deleted) ok('deleteEmployee');
    else fail('deleteEmployee', 'row not deleted');
  } catch (e) {
    fail('deleteEmployee', e);
  }

  console.log(`\nRésultat: ${passed} OK, ${failed} FAIL`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error('Fatal:', e);
  process.exit(1);
});
