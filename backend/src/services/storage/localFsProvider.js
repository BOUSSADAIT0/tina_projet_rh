import fs from 'fs';
import path from 'path';
import { pipeline } from 'stream/promises';
import { createReadStream, createWriteStream } from 'fs';
import { DOSSIERS_DIR, LEGACY_DOSSIERS_DIRS } from './paths.js';

function keyToLocalPath(key) {
  if (!key.startsWith('dossiers/')) throw new Error(`Invalid object key: ${key}`);
  return path.join(DOSSIERS_DIR, key.slice('dossiers/'.length));
}

function ensureParentDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

export function createLocalFsProvider() {
  return {
    backend: 'local',

    keyToLocalPath,

    async ensureReady() {},

    async findFolderIn(parentPrefix, folderPrefix) {
      const roots = parentPrefix === 'dossiers' ? [DOSSIERS_DIR, ...LEGACY_DOSSIERS_DIRS.slice(1)] : [];
      for (const root of roots) {
        if (!fs.existsSync(root)) continue;
        const match = fs.readdirSync(root).find((d) => d.startsWith(folderPrefix));
        if (match) return match;
      }
      return null;
    },

    async putFile(key, source, contentType) {
      const dest = keyToLocalPath(key);
      ensureParentDir(dest);
      if (Buffer.isBuffer(source)) {
        fs.writeFileSync(dest, source);
      } else if (typeof source === 'string') {
        fs.copyFileSync(source, dest);
      } else {
        throw new Error('Invalid source for putFile');
      }
      return { key, contentType };
    },

    async putText(key, text, contentType = 'text/plain') {
      const dest = keyToLocalPath(key);
      ensureParentDir(dest);
      fs.writeFileSync(dest, text == null ? '' : String(text), 'utf8');
      return { key, contentType };
    },

    async getFileStream(key) {
      const filePath = keyToLocalPath(key);
      if (!fs.existsSync(filePath)) throw new Error('File not found');
      return createReadStream(filePath);
    },

    async downloadToPath(key, destPath) {
      const src = keyToLocalPath(key);
      if (!fs.existsSync(src)) throw new Error('File not found');
      ensureParentDir(destPath);
      await pipeline(createReadStream(src), createWriteStream(destPath));
      return destPath;
    },

    async listFiles(prefix) {
      const dir = keyToLocalPath(prefix.endsWith('/') ? prefix.slice(0, -1) : prefix);
      if (!fs.existsSync(dir)) return [];
      return fs.readdirSync(dir)
        .filter((name) => {
          const full = path.join(dir, name);
          return fs.statSync(full).isFile();
        })
        .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
    },

    async exists(key) {
      return fs.existsSync(keyToLocalPath(key));
    },

    async deleteFile(key) {
      const filePath = keyToLocalPath(key);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    },

    async copyFile(srcKey, destKey) {
      const src = keyToLocalPath(srcKey);
      const dest = keyToLocalPath(destKey);
      if (!fs.existsSync(src)) throw new Error('Source file not found');
      ensureParentDir(dest);
      fs.copyFileSync(src, dest);
    },

    async healthCheck() {
      return { ok: true, backend: 'local' };
    },
  };
}
