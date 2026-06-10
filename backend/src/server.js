import fs from 'fs';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDatabase, initSchema } from './db/database.js';
import { employeesRouter } from './routes/employees.js';
import { titulairesRouter } from './routes/titulaires.js';
import { ETAPES, ETAPE_URLS } from './constants/etapes.js';
import { DOSSIERS_DIR } from './services/storageService.js';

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

app.use('/dossiers', express.static(DOSSIERS_DIR));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'tina-rh-backend' });
});

app.get('/api/etapes', (_req, res) => {
  res.json({ etapes: ETAPES, urls: ETAPE_URLS });
});

app.use('/api/employees', employeesRouter);
app.use('/api/titulaires', titulairesRouter);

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
  app.listen(PORT, HOST, () => {
    console.log(`RH API listening on http://${HOST}:${PORT}`);
    if (serveClient) console.log(`Serving client from ${clientDist}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
