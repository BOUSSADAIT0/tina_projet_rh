/**
 * Test intégration stockage — upload → liste → lecture → suppression
 * Usage: STORAGE_BACKEND=local node backend/src/scripts/integrationStorageTest.js
 */
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import { initDatabase, initSchema } from '../db/database.js';
import { createEmployee, deleteEmployee } from '../services/employeeService.js';
import {
  copierDocument,
  listerDocuments,
  materializeForReading,
} from '../services/storageService.js';
import { ensureStorageReady, getStorage, getStorageBackend } from '../services/storage/storageProvider.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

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
  console.log(`Storage integration tests (${getStorageBackend()})\n`);

  await initDatabase();
  await initSchema();
  await ensureStorageReady();

  let emp;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rh-storage-test-'));
  const tmpFile = path.join(tmpDir, 'test-doc.txt');

  try {
    emp = await createEmployee({
      nom: 'Storage',
      prenom: 'Test',
      poste: 'QA',
      nationalite: 'Française',
      dateNaissance: '1990-01-15',
      hireDate: '2024-03-01',
      departmentId: 'DEPT_BTP',
      dossierStatus: 'EN_COURS',
    });
    if (!emp?.id) throw new Error('createEmployee failed');
    ok('createEmployee');

    fs.writeFileSync(tmpFile, 'integration storage test', 'utf8');

    const { objectKey, filename } = await copierDocument(emp, 'DOSSIER_OUVERT', tmpFile, 'test-doc.txt');
    if (!objectKey || filename !== 'test-doc.txt') throw new Error('copierDocument invalid');
    ok('copierDocument');

    const listed = await listerDocuments(emp, 'DOSSIER_OUVERT');
    if (!listed.some((d) => d.name === 'test-doc.txt')) throw new Error('file not listed');
    ok('listerDocuments');

    const storage = getStorage();
    if (!(await storage.exists(objectKey))) throw new Error('object missing in storage');
    ok('storage.exists');

    const localPath = await materializeForReading(objectKey);
    const content = fs.readFileSync(localPath, 'utf8');
    if (!content.includes('integration storage test')) throw new Error('content mismatch');
    ok('materializeForReading');

    await storage.deleteFile(objectKey);
    if (await storage.exists(objectKey)) throw new Error('file still exists after delete');
    ok('deleteFile');
  } catch (e) {
    fail('storage round-trip', e);
  } finally {
    if (emp?.id) {
      try {
        await deleteEmployee(emp.id);
        ok('deleteEmployee cleanup');
      } catch (e) {
        fail('deleteEmployee cleanup', e);
      }
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log(`\nRésultat: ${passed} OK, ${failed} FAIL`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error('Fatal:', e);
  process.exit(1);
});
