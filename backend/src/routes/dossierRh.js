import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import {
  listCategories,
  getEmployeeDossier,
  updateDossierStatus,
  uploadDossierFile,
  deleteDossierFileRecord,
  moveDossierFileRecord,
  streamDossierFile,
} from '../services/dossierRhService.js';
import { pipeObjectToResponse } from '../services/storageService.js';
import { requireWrite, requireAdmin } from '../middleware/auth.js';
import { requireRhStaff, requireSelfEmployee } from '../middleware/access.js';

const router = Router();
const upload = multer({ dest: path.join(process.cwd(), 'data', 'tmp') });

router.get('/categories', (_req, res) => {
  res.json(listCategories());
});

router.get('/employee/:id', requireSelfEmployee('id'), async (req, res) => {
  try {
    const dossier = await getEmployeeDossier(req.params.id);
    if (!dossier) return res.status(404).json({ error: 'Employé introuvable' });
    res.json(dossier);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.patch('/employee/:id/status', requireWrite, requireRhStaff, async (req, res) => {
  try {
    const result = await updateDossierStatus(req.params.id, req.body.status);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/employee/:id/:categoryKey', requireWrite, requireSelfEmployee('id'), upload.array('files'), async (req, res) => {
  try {
    const files = req.files || [];
    if (files.length === 0) return res.status(400).json({ error: 'Aucun fichier' });

    const uploaded = [];
    for (const f of files) {
      const result = await uploadDossierFile(
        req.params.id,
        req.params.categoryKey,
        f.path,
        f.originalname,
      );
      if (result.error) return res.status(result.status).json({ error: result.error });
      uploaded.push(result.data);
      try { fs.unlinkSync(f.path); } catch { /* ignore */ }
    }

    res.json({ success: true, files: uploaded, dossier: await getEmployeeDossier(req.params.id) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.patch('/employee/:id/files/move', requireWrite, requireSelfEmployee('id'), async (req, res) => {
  try {
    const { filename, fromCategoryKey, toCategoryKey } = req.body || {};
    if (!filename || !fromCategoryKey || !toCategoryKey) {
      return res.status(400).json({ error: 'filename, fromCategoryKey et toCategoryKey requis' });
    }
    const result = await moveDossierFileRecord(req.params.id, {
      filename,
      fromCategoryKey,
      toCategoryKey,
    });
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.delete('/employee/:id/:categoryKey/:filename', requireAdmin, async (req, res) => {
  try {
    const result = await deleteDossierFileRecord(
      req.params.id,
      req.params.categoryKey,
      req.params.filename,
    );
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/employee/:id/:categoryKey/:filename', requireSelfEmployee('id'), async (req, res) => {
  try {
    const result = await streamDossierFile(
      req.params.id,
      req.params.categoryKey,
      req.params.filename,
    );
    if (result.error) return res.status(result.status).json({ error: result.error });
    await pipeObjectToResponse(res, result.ref.objectKey, { filename: result.ref.filename });
  } catch (err) {
    console.error(err);
    res.status(404).json({ error: err.message });
  }
});

export { router as dossierRhRouter };
