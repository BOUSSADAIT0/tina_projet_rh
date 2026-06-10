import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, '../..');
const REPO_ROOT = path.resolve(BACKEND_ROOT, '..');
export const DATA_DIR = path.join(BACKEND_ROOT, 'data');
export const DOSSIERS_DIR = path.join(DATA_DIR, 'dossiers');

const LEGACY_DOSSIERS_DIRS = [
  DOSSIERS_DIR,
  path.join(REPO_ROOT, 'rh-ui', 'data', 'dossiers'),
  path.join(REPO_ROOT, 'data', 'dossiers'),
];

export function slug(s) {
  if (s == null) return 'INCONNU';
  let x = String(s).trim().toUpperCase();
  x = x.replace(/[^A-Z0-9]+/g, '_');
  x = x.replace(/^_+|_+$/g, '');
  if (!x) x = 'INCONNU';
  return x;
}

export function slugEtape(etape) {
  if (!etape || !String(etape).trim()) return 'ETAPE_INCONNUE';
  return String(etape).trim();
}

export function findExistingDossierFolder(emp) {
  const prefix = `DOSSIER_${String(emp.id).padStart(4, '0')}_`;
  for (const root of LEGACY_DOSSIERS_DIRS) {
    if (!fs.existsSync(root)) continue;
    const match = fs.readdirSync(root).find((d) => d.startsWith(prefix));
    if (match) return path.join(root, match);
  }
  return null;
}

export function dossierPersonne(emp) {
  const existing = findExistingDossierFolder(emp);
  if (existing) return existing;

  const folder = `DOSSIER_${String(emp.id).padStart(4, '0')}_${slug(`${emp.prenom}_${emp.nom}`)}`;
  const dir = path.join(DOSSIERS_DIR, folder);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function dossierEtape(emp, etape) {
  const base = dossierPersonne(emp);
  const dir = path.join(base, slugEtape(etape));
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function copierDocument(emp, etape, sourcePath, originalName) {
  const dir = dossierEtape(emp, etape);
  const safeName = String(originalName).replace(/[\\/:*?"<>|]/g, '_');
  const dest = path.join(dir, safeName);
  fs.copyFileSync(sourcePath, dest);
  return dest;
}

export function listerDocuments(emp, etape) {
  const dir = dossierEtape(emp, etape);
  if (!fs.existsSync(dir)) return [];
  const files = fs.readdirSync(dir)
    .filter((name) => {
      const full = path.join(dir, name);
      return fs.statSync(full).isFile() && name !== 'commentaire.txt' && !name.endsWith('.eml');
    })
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  return files.map((name) => ({
    name,
    path: path.join(dir, name),
  }));
}

export function getDocumentPath(emp, etape, filename) {
  const dir = dossierEtape(emp, etape);
  const safe = path.basename(filename);
  const full = path.join(dir, safe);
  if (!full.startsWith(dir)) throw new Error('Invalid filename');
  if (!fs.existsSync(full)) throw new Error('File not found');
  return full;
}

export function sauverCommentaireEtapeFichier(emp, etape, commentaire) {
  const dir = dossierEtape(emp, etape);
  const f = path.join(dir, 'commentaire.txt');
  fs.writeFileSync(f, commentaire == null ? '' : String(commentaire), 'utf8');
}

export function chargerCommentaireEtapeFichier(emp, etape) {
  try {
    const dir = dossierEtape(emp, etape);
    const f = path.join(dir, 'commentaire.txt');
    if (!fs.existsSync(f)) return '';
    return fs.readFileSync(f, 'utf8');
  } catch {
    return '';
  }
}

export function findLegacyDossierById(id) {
  const prefix = `DOSSIER_${String(id).padStart(4, '0')}_`;
  for (const root of LEGACY_DOSSIERS_DIRS) {
    if (!fs.existsSync(root)) continue;
    const match = fs.readdirSync(root).find((d) => d.startsWith(prefix));
    if (match) return path.join(root, match);
  }
  return null;
}

export function parseMetaProperties(metaPath) {
  if (!fs.existsSync(metaPath)) return null;
  const content = fs.readFileSync(metaPath, 'utf8');
  const props = {};
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 0) continue;
    props[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return props;
}

export function dossierTitulaire(emp) {
  const base = dossierPersonne(emp);
  const dir = path.join(base, 'titulaire');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function dossierTitulaireDoc(emp, docKey) {
  const base = dossierTitulaire(emp);
  const dir = path.join(base, slugEtape(docKey));
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function copierDocumentTitulaire(emp, docKey, sourcePath, originalName) {
  const dir = dossierTitulaireDoc(emp, docKey);
  const safeName = String(originalName).replace(/[\\/:*?"<>|]/g, '_');
  const dest = path.join(dir, safeName);
  fs.copyFileSync(sourcePath, dest);
  return dest;
}

export function listerDocumentsTitulaire(emp, docKey) {
  const dir = dossierTitulaireDoc(emp, docKey);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((name) => {
      const full = path.join(dir, name);
      return fs.statSync(full).isFile();
    })
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
}

export function getDocumentTitulairePath(emp, docKey, filename) {
  const dir = dossierTitulaireDoc(emp, docKey);
  const safe = path.basename(filename);
  const full = path.join(dir, safe);
  if (!full.startsWith(dir)) throw new Error('Invalid filename');
  if (!fs.existsSync(full)) throw new Error('File not found');
  return full;
}

export function copierPhotoTitulaire(emp, sourcePath, originalName) {
  const dir = dossierTitulaire(emp);
  const ext = path.extname(originalName) || '.jpg';
  const safeName = `photo${ext.replace(/[^a-zA-Z0-9.]/g, '')}`;
  const dest = path.join(dir, safeName);
  fs.copyFileSync(sourcePath, dest);
  return { path: dest, filename: safeName };
}

export function getPhotoTitulairePath(emp, filename) {
  const dir = dossierTitulaire(emp);
  const safe = path.basename(filename);
  const full = path.join(dir, safe);
  if (!full.startsWith(dir)) throw new Error('Invalid filename');
  if (!fs.existsSync(full)) throw new Error('File not found');
  return full;
}

export function copierEtapeVersTitulaire(emp, etapeKey, docKey) {
  const sourceDir = dossierEtape(emp, etapeKey);
  if (!fs.existsSync(sourceDir)) return null;

  const files = fs.readdirSync(sourceDir).filter((name) => {
    const full = path.join(sourceDir, name);
    return fs.statSync(full).isFile()
      && name !== 'commentaire.txt'
      && !name.endsWith('.eml');
  });

  if (files.length === 0) return null;

  const destDir = dossierTitulaireDoc(emp, docKey);
  const first = files[0];
  const src = path.join(sourceDir, first);
  const dest = path.join(destDir, first.replace(/[\\/:*?"<>|]/g, '_'));
  fs.copyFileSync(src, dest);
  return path.basename(dest);
}
