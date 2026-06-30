import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const BACKEND_ROOT = path.resolve(__dirname, '../../..');
export const DATA_DIR = path.join(BACKEND_ROOT, 'data');
export const DOSSIERS_DIR = path.join(DATA_DIR, 'dossiers');
export const TMP_DIR = path.join(DATA_DIR, 'tmp');
export const LEGACY_DOSSIERS_DIRS = [
  DOSSIERS_DIR,
  path.join(BACKEND_ROOT, '..', 'data', 'dossiers'),
];
