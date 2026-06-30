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
  moveTitulaireDocument,
} from '../services/titulaireService.js';
import { syncDossierMoveForTitulaireDoc } from '../services/dossierRhService.js';
import { analyzeDocumentFile } from '../services/documentReaderService.js';
import {
  copierDocumentTitulaire,
  getDocumentTitulaireRef,
  copierPhotoTitulaire,
  getPhotoTitulaireRef,
  materializeForReading,
  pipeObjectToResponse,
  deleteDocumentTitulaireFile,
  listerDocumentsTitulaire,
} from '../services/storageService.js';
import { deleteEmployee, getEmployeeById } from '../services/employeeService.js';
import { requireWrite, requireAdmin } from '../middleware/auth.js';
import { requireRhStaff, requireSelfEmployee } from '../middleware/access.js';
import {
  getPortalAccountStatus,
  regenerateTitulairePassword,
} from '../services/authService.js';
import { validateTitulaireProfileUpdate } from '../validators/employeeValidator.js';

const router = Router();
const upload = multer({ dest: path.join(process.cwd(), 'data', 'tmp') });

router.get('/stats', requireRhStaff, async (_req, res) => {
  try {
    const stats = await computeStats();
    res.json(stats);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/', requireRhStaff, async (req, res) => {
  try {
    const titulaires = await listTitulaires(req.query.q, req.query.filtre);
    res.json(titulaires);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/portal-account', requireWrite, requireRhStaff, async (req, res) => {
  try {
    const emp = await getTitulaireById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Titulaire introuvable' });
    const status = await getPortalAccountStatus(req.params.id);
    res.json(status);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/portal-account/regenerate', requireWrite, requireRhStaff, async (req, res) => {
  try {
    const emp = await getTitulaireById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Titulaire introuvable' });
    const result = await regenerateTitulairePassword(req.params.id);
    if (result.error) return res.status(result.status || 400).json({ error: result.error });
    res.json({
      hasAccount: true,
      email: result.email,
      mustChangePassword: true,
      temporaryPassword: result.temporaryPassword,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', requireSelfEmployee('id'), async (req, res) => {
  try {
    const emp = await getTitulaireById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Titulaire introuvable' });
    res.json(emp);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', requireWrite, requireRhStaff, async (req, res) => {
  try {
    const existing = await getEmployeeById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Employé introuvable' });

    const merged = {
      prenom: req.body.prenom !== undefined ? req.body.prenom : existing.prenom,
      nom: req.body.nom !== undefined ? req.body.nom : existing.nom,
      poste: req.body.poste !== undefined ? req.body.poste : existing.poste,
      nationalite: req.body.nationalite !== undefined ? req.body.nationalite : existing.nationalite,
      email: req.body.email !== undefined ? req.body.email : existing.email,
      telephone: req.body.telephone !== undefined ? req.body.telephone : existing.telephone,
      departmentId: req.body.departmentId !== undefined ? req.body.departmentId : existing.departmentId,
      dossierStatus: req.body.dossierStatus !== undefined ? req.body.dossierStatus : existing.dossierStatus,
      hireDate: req.body.hireDate !== undefined ? req.body.hireDate : existing.hireDate,
    };

    const validation = validateTitulaireProfileUpdate(merged);
    if (!validation.ok) {
      return res.status(400).json({
        error: validation.errors[0] || 'Données employé invalides',
        errors: validation.errors,
      });
    }

    const result = await updateTitulaire(req.params.id, req.body);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const ok = await deleteEmployee(req.params.id);
    if (!ok) return res.status(404).json({ error: 'Titulaire introuvable' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/documents/move', requireWrite, requireRhStaff, async (req, res) => {
  try {
    const { fromDocKey, toDocKey, filename } = req.body || {};
    const result = await moveTitulaireDocument(req.params.id, { fromDocKey, toDocKey, filename });
    if (result.error) return res.status(result.status || 400).json({ error: result.error });

    try {
      await syncDossierMoveForTitulaireDoc(req.params.id, {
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

router.patch('/:id/documents/:key', requireWrite, requireRhStaff, async (req, res) => {
  try {
    const result = await updateDocument(req.params.id, req.params.key, req.body);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/documents/:key', requireSelfEmployee('id'), async (req, res) => {
  try {
    const emp = await getTitulaireById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Titulaire introuvable' });
    const fichiers = await listerDocumentsTitulaire(emp, req.params.key);
    res.json({ fichiers });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/documents/:key', requireWrite, requireRhStaff, upload.array('files'), async (req, res) => {
  try {
    const emp = await getTitulaireById(req.params.id);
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
      const fileResult = await setDocumentFile(req.params.id, req.params.key, lastFilename);
      if (!fileResult.error) {
        employee = fileResult.data;
        if (extraction.dateDelivrance || extraction.dateExpiration) {
          const applyResult = await applyDocumentExtraction(
            req.params.id, req.params.key, extraction, { overwrite: true },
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

router.post('/:id/documents/:key/analyze', requireWrite, requireRhStaff, async (req, res) => {
  try {
    const emp = await getTitulaireById(req.params.id);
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

router.get('/:id/documents/:key/:filename', requireSelfEmployee('id'), async (req, res) => {
  try {
    const emp = await getTitulaireById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Titulaire introuvable' });
    const ref = await getDocumentTitulaireRef(emp, req.params.key, req.params.filename);
    await pipeObjectToResponse(res, ref.objectKey, { filename: ref.filename });
  } catch (err) {
    console.error(err);
    res.status(404).json({ error: err.message });
  }
});

router.delete('/:id/documents/:key/:filename', requireAdmin, async (req, res) => {
  try {
    const emp = await getTitulaireById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Titulaire introuvable' });
    await deleteDocumentTitulaireFile(emp, req.params.key, req.params.filename);
    const fichiers = await listerDocumentsTitulaire(emp, req.params.key);
    const nextFile = fichiers[fichiers.length - 1] || null;
    if (nextFile) {
      await setDocumentFile(req.params.id, req.params.key, nextFile);
    } else {
      await updateDocument(req.params.id, req.params.key, { fichier: null });
    }
    const updated = await getTitulaireById(req.params.id);
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(404).json({ error: err.message });
  }
});

router.post('/:id/photo', requireWrite, requireRhStaff, upload.single('photo'), async (req, res) => {
  try {
    const emp = await getTitulaireById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Titulaire introuvable' });
    if (!req.file) return res.status(400).json({ error: 'Aucun fichier' });

    const { filename } = await copierPhotoTitulaire(emp, req.file.path, req.file.originalname);
    try { fs.unlinkSync(req.file.path); } catch { /* ignore */ }

    const result = await setPhoto(req.params.id, filename);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/photo', requireSelfEmployee('id'), async (req, res) => {
  try {
    const emp = await getTitulaireById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Titulaire introuvable' });
    if (!emp.titulaire?.photo) return res.status(404).json({ error: 'Photo introuvable' });
    const ref = await getPhotoTitulaireRef(emp, emp.titulaire.photo);
    await pipeObjectToResponse(res, ref.objectKey, { filename: ref.filename });
  } catch (err) {
    console.error(err);
    res.status(404).json({ error: err.message });
  }
});

router.post('/:id/documents-custom', requireWrite, requireRhStaff, async (req, res) => {
  try {
    const result = await addCustomDocument(req.params.id, req.body.label);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id/documents-custom/:key', requireAdmin, async (req, res) => {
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
