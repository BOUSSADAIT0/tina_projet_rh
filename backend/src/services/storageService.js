import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { DATA_DIR, DOSSIERS_DIR, TMP_DIR, LEGACY_DOSSIERS_DIRS } from './storage/paths.js';
import {
  slug,
  slugEtape,
  buildObjectKey,
  defaultEmployeeFolder,
  employeeFolderPrefix,
  safeFilename,
  prefixForFolder,
} from './storage/objectKeys.js';
import { getStorage, getStorageBackend } from './storage/storageProvider.js';

export { slug, slugEtape, DATA_DIR, DOSSIERS_DIR };

async function resolveEmployeeFolder(emp) {
  const storage = getStorage();
  const prefix = employeeFolderPrefix(emp.id);
  const existing = await storage.findFolderIn('dossiers', prefix);
  return existing || defaultEmployeeFolder(emp);
}

export async function dossierPersonne(emp) {
  const folder = await resolveEmployeeFolder(emp);
  const storage = getStorage();
  if (storage.backend === 'local') {
    const dir = path.join(DOSSIERS_DIR, folder);
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }
  return prefixForFolder(folder);
}

export async function dossierEtape(emp, etape) {
  const folder = await resolveEmployeeFolder(emp);
  const keyPrefix = buildObjectKey(folder, [slugEtape(etape)]);
  const storage = getStorage();
  if (storage.backend === 'local') {
    const dir = path.join(DOSSIERS_DIR, folder, slugEtape(etape));
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }
  return `${keyPrefix}/`;
}

function isDocumentFile(name) {
  return name !== 'commentaire.txt' && !name.endsWith('.eml');
}

export async function copierDocument(emp, etape, sourcePath, originalName) {
  const folder = await resolveEmployeeFolder(emp);
  const name = safeFilename(originalName);
  const key = buildObjectKey(folder, [slugEtape(etape), name]);
  await getStorage().putFile(key, sourcePath);
  return { objectKey: key, filename: name };
}

export async function listerDocuments(emp, etape) {
  const folder = await resolveEmployeeFolder(emp);
  const prefix = `${buildObjectKey(folder, [slugEtape(etape)])}/`;
  const names = await getStorage().listFiles(prefix);
  return names
    .filter(isDocumentFile)
    .map((name) => ({
      name,
      objectKey: `${prefix}${name}`,
    }));
}

export async function getDocumentRef(emp, etape, filename) {
  const folder = await resolveEmployeeFolder(emp);
  const name = safeFilename(path.basename(filename));
  const objectKey = buildObjectKey(folder, [slugEtape(etape), name]);
  const storage = getStorage();
  if (!(await storage.exists(objectKey))) throw new Error('File not found');
  return { objectKey, filename: name };
}

/** @deprecated use getDocumentRef — returns local path when backend=local */
export async function getDocumentPath(emp, etape, filename) {
  const ref = await getDocumentRef(emp, etape, filename);
  return materializeForReading(ref.objectKey);
}

export async function sauverCommentaireEtapeFichier(emp, etape, commentaire) {
  const folder = await resolveEmployeeFolder(emp);
  const key = buildObjectKey(folder, [slugEtape(etape), 'commentaire.txt']);
  await getStorage().putText(key, commentaire == null ? '' : String(commentaire));
}

export async function chargerCommentaireEtapeFichier(emp, etape) {
  try {
    const folder = await resolveEmployeeFolder(emp);
    const key = buildObjectKey(folder, [slugEtape(etape), 'commentaire.txt']);
    const storage = getStorage();
    if (!(await storage.exists(key))) return '';
    const tmp = path.join(TMP_DIR, `comment_${crypto.randomBytes(8).toString('hex')}.txt`);
    await storage.downloadToPath(key, tmp);
    const text = fs.readFileSync(tmp, 'utf8');
    try { fs.unlinkSync(tmp); } catch { /* ignore */ }
    return text;
  } catch {
    return '';
  }
}

export function findLegacyDossierById(id) {
  const prefix = employeeFolderPrefix(id);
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

export async function dossierTitulaire(emp) {
  const folder = await resolveEmployeeFolder(emp);
  const storage = getStorage();
  if (storage.backend === 'local') {
    const dir = path.join(DOSSIERS_DIR, folder, 'titulaire');
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }
  return `${buildObjectKey(folder, ['titulaire'])}/`;
}

export async function dossierTitulaireDoc(emp, docKey) {
  const folder = await resolveEmployeeFolder(emp);
  const storage = getStorage();
  if (storage.backend === 'local') {
    const dir = path.join(DOSSIERS_DIR, folder, 'titulaire', slugEtape(docKey));
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }
  return `${buildObjectKey(folder, ['titulaire', slugEtape(docKey)])}/`;
}

export async function copierDocumentTitulaire(emp, docKey, sourcePath, originalName) {
  const folder = await resolveEmployeeFolder(emp);
  const name = safeFilename(originalName);
  const key = buildObjectKey(folder, ['titulaire', slugEtape(docKey), name]);
  await getStorage().putFile(key, sourcePath);
  return { objectKey: key, filename: name };
}

export async function listerDocumentsTitulaire(emp, docKey) {
  const folder = await resolveEmployeeFolder(emp);
  const prefix = `${buildObjectKey(folder, ['titulaire', slugEtape(docKey)])}/`;
  return getStorage().listFiles(prefix);
}

export async function getDocumentTitulaireRef(emp, docKey, filename) {
  const folder = await resolveEmployeeFolder(emp);
  const name = safeFilename(path.basename(filename));
  const objectKey = buildObjectKey(folder, ['titulaire', slugEtape(docKey), name]);
  const storage = getStorage();
  if (!(await storage.exists(objectKey))) throw new Error('File not found');
  return { objectKey, filename: name };
}

export async function getDocumentTitulairePath(emp, docKey, filename) {
  const ref = await getDocumentTitulaireRef(emp, docKey, filename);
  return materializeForReading(ref.objectKey);
}

export async function deleteDocumentTitulaireFile(emp, docKey, filename) {
  const ref = await getDocumentTitulaireRef(emp, docKey, filename);
  await getStorage().deleteFile(ref.objectKey);
  return ref;
}

export async function moveDocumentTitulaireFile(emp, fromDocKey, toDocKey, filename, destFilename = null) {
  const ref = await getDocumentTitulaireRef(emp, fromDocKey, filename);
  const folder = await resolveEmployeeFolder(emp);
  const name = safeFilename(destFilename || ref.filename);
  const destKey = buildObjectKey(folder, ['titulaire', slugEtape(toDocKey), name]);
  const storage = getStorage();
  await storage.copyFile(ref.objectKey, destKey);
  await storage.deleteFile(ref.objectKey);
  return { objectKey: destKey, filename: name };
}

export async function copierPhotoTitulaire(emp, sourcePath, originalName) {
  const folder = await resolveEmployeeFolder(emp);
  const ext = path.extname(originalName) || '.jpg';
  const safeName = `photo${ext.replace(/[^a-zA-Z0-9.]/g, '')}`;
  const key = buildObjectKey(folder, ['titulaire', safeName]);
  await getStorage().putFile(key, sourcePath);
  return { objectKey: key, filename: safeName };
}

export async function getPhotoTitulaireRef(emp, filename) {
  const folder = await resolveEmployeeFolder(emp);
  const name = safeFilename(path.basename(filename));
  const objectKey = buildObjectKey(folder, ['titulaire', name]);
  const storage = getStorage();
  if (!(await storage.exists(objectKey))) throw new Error('File not found');
  return { objectKey, filename: name };
}

export async function getPhotoTitulairePath(emp, filename) {
  const ref = await getPhotoTitulaireRef(emp, filename);
  return materializeForReading(ref.objectKey);
}

export async function copierEtapeVersTitulaire(emp, etapeKey, docKey) {
  const folder = await resolveEmployeeFolder(emp);
  const sourcePrefix = `${buildObjectKey(folder, [slugEtape(etapeKey)])}/`;
  const storage = getStorage();
  const files = (await storage.listFiles(sourcePrefix)).filter(isDocumentFile);
  if (files.length === 0) return null;

  const first = files[0];
  const srcKey = `${sourcePrefix}${first}`;
  const destName = safeFilename(first);
  const destKey = buildObjectKey(folder, ['titulaire', slugEtape(docKey), destName]);
  await storage.copyFile(srcKey, destKey);
  return destName;
}

export async function copierDossierCategoryVersTitulaire(emp, categoryKey, docKey) {
  const folder = await resolveEmployeeFolder(emp);
  const sourcePrefix = `${buildObjectKey(folder, ['dossier_rh', slugEtape(categoryKey)])}/`;
  const storage = getStorage();
  const files = (await storage.listFiles(sourcePrefix)).filter(isDocumentFile);
  if (files.length === 0) return null;

  const first = files[0];
  const srcKey = `${sourcePrefix}${first}`;
  const destName = safeFilename(first);
  const destKey = buildObjectKey(folder, ['titulaire', slugEtape(docKey), destName]);
  await storage.copyFile(srcKey, destKey);
  return destName;
}

export async function copierDossierRhFile(emp, categoryKey, sourcePath, originalName) {
  const folder = await resolveEmployeeFolder(emp);
  const name = safeFilename(originalName);
  const key = buildObjectKey(folder, ['dossier_rh', slugEtape(categoryKey), name]);
  await getStorage().putFile(key, sourcePath);
  return { objectKey: key, filename: name };
}

export async function listerDossierRhFiles(emp, categoryKey) {
  const folder = await resolveEmployeeFolder(emp);
  const prefix = `${buildObjectKey(folder, ['dossier_rh', slugEtape(categoryKey)])}/`;
  return getStorage().listFiles(prefix);
}

export async function getDossierRhFileRef(emp, categoryKey, filename) {
  const folder = await resolveEmployeeFolder(emp);
  const name = safeFilename(path.basename(filename));
  const objectKey = buildObjectKey(folder, ['dossier_rh', slugEtape(categoryKey), name]);
  const storage = getStorage();
  if (!(await storage.exists(objectKey))) throw new Error('File not found');
  return { objectKey, filename: name };
}

export async function deleteDossierRhFile(emp, categoryKey, filename) {
  const ref = await getDossierRhFileRef(emp, categoryKey, filename);
  await getStorage().deleteFile(ref.objectKey);
}

export async function moveDossierRhFile(emp, fromCategory, toCategory, filename, destFilename = null) {
  const ref = await getDossierRhFileRef(emp, fromCategory, filename);
  const folder = await resolveEmployeeFolder(emp);
  const name = safeFilename(destFilename || ref.filename);
  const destKey = buildObjectKey(folder, ['dossier_rh', slugEtape(toCategory), name]);
  const storage = getStorage();
  await storage.copyFile(ref.objectKey, destKey);
  await storage.deleteFile(ref.objectKey);
  return { objectKey: destKey, filename: name };
}

export async function materializeForReading(objectKey) {
  const storage = getStorage();
  if (storage.backend === 'local' && storage.keyToLocalPath) {
    return storage.keyToLocalPath(objectKey);
  }
  fs.mkdirSync(TMP_DIR, { recursive: true });
  const hash = crypto.createHash('sha1').update(objectKey).digest('hex').slice(0, 12);
  const base = path.basename(objectKey);
  const tmpPath = path.join(TMP_DIR, `read_${hash}_${base}`);
  if (!fs.existsSync(tmpPath)) {
    await storage.downloadToPath(objectKey, tmpPath);
  }
  return tmpPath;
}

const MIME_BY_EXT = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

export function contentTypeFromFilename(filename) {
  const ext = path.extname(filename || '').toLowerCase();
  return MIME_BY_EXT[ext] || 'application/octet-stream';
}

export async function pipeObjectToResponse(res, objectKey, { filename, download = false } = {}) {
  const storage = getStorage();
  if (!(await storage.exists(objectKey))) throw new Error('File not found');
  const stream = await storage.getFileStream(objectKey);
  const name = filename || path.basename(objectKey);
  res.setHeader('Content-Type', contentTypeFromFilename(name));
  if (filename) {
    const disposition = download ? 'attachment' : 'inline';
    res.setHeader('Content-Disposition', `${disposition}; filename="${filename}"`);
  }
  stream.pipe(res);
}

export function isMinioBackend() {
  return getStorageBackend() === 'minio';
}
