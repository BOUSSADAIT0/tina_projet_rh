import { createLocalFsProvider } from './localFsProvider.js';
import { createMinioProvider } from './minioProvider.js';

let storageInstance = null;

export function getStorageBackend() {
  return (process.env.STORAGE_BACKEND || 'local').toLowerCase();
}

export function getStorage() {
  if (!storageInstance) {
    const backend = getStorageBackend();
    storageInstance = backend === 'minio'
      ? createMinioProvider()
      : createLocalFsProvider();
  }
  return storageInstance;
}

export function resetStorageForTests() {
  storageInstance = null;
}

export async function ensureStorageReady() {
  const storage = getStorage();
  await storage.ensureReady();
  return storage;
}
