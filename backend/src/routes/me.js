import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import {
  getTitulaireById,
  updateDocument,
  setDocumentFile,
  setPhoto,
  applyDocumentExtraction,
  moveTitulaireDocument,
  updateSelfServiceProfile,
} from '../services/titulaireService.js';
import { syncDossierMoveForTitulaireDoc } from '../services/dossierRhService.js';
import { analyzeDocumentFile } from '../services/documentReaderService.js';
import {
  copierDocumentTitulaire,
  getDocumentTitulaireRef,
  copierPhotoTitulaire,
  materializeForReading,
} from '../services/storageService.js';
import { changePassword } from '../services/authService.js';
import { requireTitulaire } from '../middleware/access.js';
import { requireWrite } from '../middleware/auth.js';
import { validateSelfServiceProfile } from '../validators/employeeValidator.js';

const router = Router();
const upload = multer({ dest: path.join(process.cwd(), 'data', 'tmp') });

router.use(requireTitulaire);

router.get('/', async (req, res) => {
  try {
    const emp = await getTitulaireById(req.user.employeeId);
    if (!emp) return res.status(404).json({ error: 'Dossier introuvable' });
    res.json(emp);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.put('/profile', requireWrite, async (req, res) => {
  try {
    const merged = {
      email: req.body.email,
      telephone: req.body.telephone,
    };
    const validation = validateSelfServiceProfile(merged);
    if (!validation.ok) {
      return res.status(400).json({
        error: validation.errors[0] || 'Données invalides',
        errors: validation.errors,
      });
    }
    const result = await updateSelfServiceProfile(req.user.employeeId, merged);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.patch('/password', requireWrite, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    const result = await changePassword(req.user.id, currentPassword, newPassword);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/photo', requireWrite, upload.single('photo'), async (req, res) => {
  try {
    const emp = await getTitulaireById(req.user.employeeId);
    if (!emp) return res.status(404).json({ error: 'Titulaire introuvable' });
    if (!req.file) return res.status(400).json({ error: 'Aucun fichier' });

    const { filename } = await copierPhotoTitulaire(emp, req.file.path, req.file.originalname);
    try { fs.unlinkSync(req.file.path); } catch { /* ignore */ }

    const result = await setPhoto(req.user.employeeId, filename);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.patch('/documents/move', requireWrite, async (req, res) => {
  try {
    const { fromDocKey, toDocKey, filename } = req.body || {};
    const result = await moveTitulaireDocument(req.user.employeeId, { fromDocKey, toDocKey, filename });
    if (result.error) return res.status(result.status || 400).json({ error: result.error });

    try {
      await syncDossierMoveForTitulaireDoc(req.user.employeeId, {
        fromDocKey: result.fromDocKey,
        toDocKey: result.toDocKey,
        sourceFilename: result.sourceFilename,
      });
    } catch (syncErr) {
      console.warn('Sync dossier RH après déplacement titulaire:', syncErr.message);
    }

    res.json(result.data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.patch('/documents/:key', requireWrite, async (req, res) => {
  try {
    const result = await updateDocument(req.user.employeeId, req.params.key, req.body);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/documents/:key', requireWrite, upload.array('files'), async (req, res) => {
  try {
    const emp = await getTitulaireById(req.user.employeeId);
    if (!emp) return res.status(404).json({ error: 'Titulaire introuvable' });

    const files = req.files || [];
    if (files.length === 0) return res.status(400).json({ error: 'Aucun fichier' });

    const saved = [];
    let lastFilename = null;
    let extraction = null;
    let employee = emp;
    let applied = {};

    for (const f of files) {
      const { filename } = await copierDocumentTitulaire(emp, req.params.key, f.path, f.originalname);
      saved.push(filename);
      lastFilename = filename;
      try { fs.unlinkSync(f.path); } catch { /* ignore */ }
    }

    if (lastFilename) {
      const filePath = await materializeForReading(
        (await getDocumentTitulaireRef(emp, req.params.key, lastFilename)).objectKey,
      );
      extraction = await analyzeDocumentFile(filePath);
      const fileResult = await setDocumentFile(req.user.employeeId, req.params.key, lastFilename);
      if (!fileResult.error) {
        employee = fileResult.data;
        if (extraction.dateDelivrance || extraction.dateExpiration) {
          const applyResult = await applyDocumentExtraction(
            req.user.employeeId, req.params.key, extraction, { overwrite: true },
          );
          if (!applyResult.error) {
            employee = applyResult.data;
            applied = applyResult.applied || {};
          }
        }
      }
    }

    res.json({ employee, saved, extraction, applied });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/documents/:key/analyze', requireWrite, async (req, res) => {
  try {
    const emp = await getTitulaireById(req.user.employeeId);
    if (!emp) return res.status(404).json({ error: 'Titulaire introuvable' });

    const doc = emp.titulaire?.documents?.find((d) => d.key === req.params.key);
    if (!doc?.fichier) {
      return res.status(400).json({ error: 'Aucun fichier à analyser' });
    }

    const ref = await getDocumentTitulaireRef(emp, req.params.key, doc.fichier);
    const filePath = await materializeForReading(ref.objectKey);
    const extraction = await analyzeDocumentFile(filePath);

    let employee = emp;
    let applied = {};

    if (extraction.dateDelivrance || extraction.dateExpiration) {
      const applyResult = await applyDocumentExtraction(
        req.user.employeeId,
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

export { router as meRouter };
