import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import {
  listTitulaires,
  getTitulaireById,
  updateTitulaire,
  updateDocument,
  addCustomDocument,
  removeCustomDocument,
  setDocumentFile,
  setPhoto,
  computeStats,
  applyDocumentExtraction,
} from '../services/titulaireService.js';
import { analyzeDocumentFile } from '../services/documentReaderService.js';
import {
  copierDocumentTitulaire,
  getDocumentTitulairePath,
  copierPhotoTitulaire,
  getPhotoTitulairePath,
} from '../services/storageService.js';

const router = Router();
const upload = multer({ dest: path.join(process.cwd(), 'data', 'tmp') });

router.get('/stats', async (_req, res) => {
  try {
    const stats = await computeStats();
    res.json(stats);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/', async (req, res) => {
  try {
    const titulaires = await listTitulaires(req.query.q, req.query.filtre);
    res.json(titulaires);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const emp = await getTitulaireById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Titulaire introuvable' });
    res.json(emp);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const result = await updateTitulaire(req.params.id, req.body);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/documents/:key', async (req, res) => {
  try {
    const result = await updateDocument(req.params.id, req.params.key, req.body);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/documents/:key', upload.array('files'), async (req, res) => {
  try {
    const emp = await getTitulaireById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Titulaire introuvable' });

    const files = req.files || [];
    if (files.length === 0) return res.status(400).json({ error: 'Aucun fichier' });

    const f = files[0];
    const dest = copierDocumentTitulaire(emp, req.params.key, f.path, f.originalname);
    const filename = path.basename(dest);

    const extraction = await analyzeDocumentFile(dest);

    const fileResult = await setDocumentFile(req.params.id, req.params.key, filename);
    if (fileResult.error) return res.status(fileResult.status).json({ error: fileResult.error });

    let employee = fileResult.data;
    let applied = {};

    if (extraction.dateDelivrance || extraction.dateExpiration) {
      const applyResult = await applyDocumentExtraction(
        req.params.id,
        req.params.key,
        extraction,
        { overwrite: true },
      );
      if (!applyResult.error) {
        employee = applyResult.data;
        applied = applyResult.applied || {};
      }
    }

    try { fs.unlinkSync(f.path); } catch { /* ignore */ }

    res.json({ employee, extraction, applied });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/documents/:key/analyze', async (req, res) => {
  try {
    const emp = await getTitulaireById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Titulaire introuvable' });

    const doc = emp.titulaire?.documents?.find((d) => d.key === req.params.key);
    if (!doc?.fichier) {
      return res.status(400).json({ error: 'Aucun fichier à analyser' });
    }

    const filePath = getDocumentTitulairePath(emp, req.params.key, doc.fichier);
    const extraction = await analyzeDocumentFile(filePath);

    let employee = emp;
    let applied = {};

    if (extraction.dateDelivrance || extraction.dateExpiration) {
      const applyResult = await applyDocumentExtraction(
        req.params.id,
        req.params.key,
        extraction,
        { overwrite: req.body?.overwrite !== false },
      );
      if (!applyResult.error) {
        employee = applyResult.data;
        applied = applyResult.applied || {};
      }
    }

    res.json({ employee, extraction, applied });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/documents/:key/:filename', async (req, res) => {
  try {
    const emp = await getTitulaireById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Titulaire introuvable' });
    const filePath = getDocumentTitulairePath(emp, req.params.key, req.params.filename);
    res.sendFile(path.resolve(filePath));
  } catch (err) {
    console.error(err);
    res.status(404).json({ error: err.message });
  }
});

router.post('/:id/photo', upload.single('photo'), async (req, res) => {
  try {
    const emp = await getTitulaireById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Titulaire introuvable' });
    if (!req.file) return res.status(400).json({ error: 'Aucun fichier' });

    const { filename } = copierPhotoTitulaire(emp, req.file.path, req.file.originalname);
    try { fs.unlinkSync(req.file.path); } catch { /* ignore */ }

    const result = await setPhoto(req.params.id, filename);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/photo', async (req, res) => {
  try {
    const emp = await getTitulaireById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Titulaire introuvable' });
    if (!emp.titulaire?.photo) return res.status(404).json({ error: 'Photo introuvable' });
    const filePath = getPhotoTitulairePath(emp, emp.titulaire.photo);
    res.sendFile(path.resolve(filePath));
  } catch (err) {
    console.error(err);
    res.status(404).json({ error: err.message });
  }
});

router.post('/:id/documents-custom', async (req, res) => {
  try {
    const result = await addCustomDocument(req.params.id, req.body.label);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id/documents-custom/:key', async (req, res) => {
  try {
    const result = await removeCustomDocument(req.params.id, req.params.key);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export { router as titulairesRouter };
