import fs from 'fs';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDatabase, initSchema, query } from './db/database.js';
import { employeesRouter } from './routes/employees.js';
import { titulairesRouter } from './routes/titulaires.js';
import { exportRouter } from './routes/export.js';
import { analyticsRouter } from './routes/analytics.js';
import { dossierRhRouter } from './routes/dossierRh.js';
import { authRouter } from './routes/auth.js';
import { refRouter } from './routes/ref.js';
import { adminRouter } from './routes/admin.js';
import { meRouter } from './routes/me.js';
import { ETAPES, ETAPE_URLS } from './constants/etapes.js';
import { DOSSIERS_DIR, isMinioBackend } from './services/storageService.js';
import { ensureStorageReady, getStorageBackend } from './services/storage/storageProvider.js';
import { requireAuth } from './middleware/auth.js';
import { ensureAdminUser } from './services/authService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3002;
const HOST = process.env.HOST || '0.0.0.0';

const backendRoot = path.resolve(__dirname, '..');
const clientDist = process.env.CLIENT_DIST
  ? path.resolve(process.env.CLIENT_DIST)
  : path.resolve(backendRoot, '..', 'frontend', 'dist');

const serveClient =
  fs.existsSync(clientDist) &&
  (process.env.SERVE_CLIENT === '1' || process.env.NODE_ENV === 'production');

app.use(cors());
app.use(express.json());

fs.mkdirSync(DOSSIERS_DIR, { recursive: true });
fs.mkdirSync(path.join(backendRoot, 'data', 'tmp'), { recursive: true });

if (!isMinioBackend()) {
  app.use('/dossiers', express.static(DOSSIERS_DIR));
}

app.get('/api/health', async (_req, res) => {
  try {
    await query('SELECT 1');
    const storage = await ensureStorageReady();
    const storageHealth = await storage.healthCheck();
    res.json({
      ok: true,
      service: 'tina-rh-backend',
      database: 'postgresql',
      storage: {
        backend: getStorageBackend(),
        ...storageHealth,
      },
    });
  } catch (err) {
    res.status(503).json({ ok: false, service: 'tina-rh-backend', error: err.message });
  }
});

app.get('/api/etapes', requireAuth, (_req, res) => {
  res.json({ etapes: ETAPES, urls: ETAPE_URLS });
});

app.use('/api/auth', authRouter);
app.use('/api/me', requireAuth, meRouter);
app.use('/api/ref', requireAuth, refRouter);
app.use('/api/employees', requireAuth, employeesRouter);
app.use('/api/titulaires', requireAuth, titulairesRouter);
app.use('/api/export', exportRouter);
app.use('/api/analytics', requireAuth, analyticsRouter);
app.use('/api/dossier-rh', requireAuth, dossierRhRouter);
app.use('/api/admin', requireAuth, adminRouter);

if (serveClient) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/dossiers')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

async function start() {
  await initDatabase();
  await initSchema();
  await ensureAdminUser();
  await ensureStorageReady();
  app.listen(PORT, HOST, () => {
    console.log(`RH API listening on http://${HOST}:${PORT}`);
    console.log(`Storage backend: ${getStorageBackend()}`);
    if (serveClient) console.log(`Serving client from ${clientDist}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
