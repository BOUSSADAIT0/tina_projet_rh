import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import {
  listEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  setEtapeCourante,
  updateEtape,
  startStepDeadline,
  enrichCommentFromFile,
} from '../services/employeeService.js';
import {
  listerDocuments,
  getDocumentRef,
  copierDocument,
  dossierEtape,
  pipeObjectToResponse,
  isMinioBackend,
} from '../services/storageService.js';
import { creerMailRelance } from '../services/relanceService.js';
import { requireWrite, requireAdmin } from '../middleware/auth.js';
import { requireRhStaff, requireSelfEmployee } from '../middleware/access.js';
import {
  validateEmployeeProfile,
  validateTitulaireProfileUpdate,
} from '../validators/employeeValidator.js';

const router = Router();
const upload = multer({ dest: path.join(process.cwd(), 'data', 'tmp') });

router.get('/', requireRhStaff, async (req, res) => {
  try {
    const employees = await listEmployees(req.query.q, req.query.parcours);
    res.json(employees);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', requireSelfEmployee('id'), async (req, res) => {
  try {
    let emp = await getEmployeeById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Employé introuvable' });
    emp = await enrichCommentFromFile(emp);
    res.json(emp);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/', requireWrite, requireRhStaff, async (req, res) => {
  try {
    const validation = validateEmployeeProfile(req.body);
    if (!validation.ok) {
      return res.status(400).json({
        error: validation.errors[0] || 'Données employé invalides',
        errors: validation.errors,
      });
    }
    const emp = await createEmployee(req.body);
    res.status(201).json(emp);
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
      dateNaissance: req.body.dateNaissance !== undefined ? req.body.dateNaissance : existing.dateNaissance,
      hireDate: req.body.hireDate !== undefined ? req.body.hireDate : existing.hireDate,
    };

    const validation = validateEmployeeProfile(merged);
    if (!validation.ok) {
      return res.status(400).json({
        error: validation.errors[0] || 'Données employé invalides',
        errors: validation.errors,
      });
    }

    const emp = await updateEmployee(req.params.id, req.body);
    if (!emp) return res.status(404).json({ error: 'Employé introuvable' });
    res.json(emp);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const ok = await deleteEmployee(req.params.id);
    if (!ok) return res.status(404).json({ error: 'Employé introuvable' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/etape-courante', requireWrite, requireRhStaff, async (req, res) => {
  try {
    const { etape } = req.body;
    const result = await setEtapeCourante(req.params.id, etape);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/etapes/:key', requireWrite, requireRhStaff, async (req, res) => {
  try {
    const result = await updateEtape(req.params.id, req.params.key, req.body);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/documents/:etape', requireRhStaff, async (req, res) => {
  try {
    const emp = await getEmployeeById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Employé introuvable' });
    const docs = await listerDocuments(emp, req.params.etape);
    res.json(docs.map((d) => ({ name: d.name })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/documents/:etape', requireWrite, requireRhStaff, upload.array('files'), async (req, res) => {
  try {
    const emp = await getEmployeeById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Employé introuvable' });

    const files = req.files || [];
    const saved = [];
    for (const f of files) {
      const { filename } = await copierDocument(emp, req.params.etape, f.path, f.originalname);
      saved.push(filename);
      try { fs.unlinkSync(f.path); } catch { /* ignore */ }
    }

    res.json({ success: true, files: saved });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/documents/:etape/:filename', requireRhStaff, async (req, res) => {
  try {
    const emp = await getEmployeeById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Employé introuvable' });
    const ref = await getDocumentRef(emp, req.params.etape, req.params.filename);
    await pipeObjectToResponse(res, ref.objectKey, { filename: ref.filename });
  } catch (err) {
    console.error(err);
    res.status(404).json({ error: err.message });
  }
});

router.post('/:id/relance/:etape', requireWrite, requireRhStaff, async (req, res) => {
  try {
    const { etape } = req.params;
    if (etape !== 'RELANCE_1' && etape !== 'RELANCE_2') {
      return res.status(400).json({ error: 'Relance autorisée uniquement sur RELANCE_1 ou RELANCE_2' });
    }
    const emp = await getEmployeeById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Employé introuvable' });

    await startStepDeadline(req.params.id, etape);
    const objectKey = await creerMailRelance(emp, etape);
    await pipeObjectToResponse(res, objectKey, { filename: 'relance_AT.eml', download: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/dossier/:etape', requireRhStaff, async (req, res) => {
  try {
    const emp = await getEmployeeById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Employé introuvable' });
    const location = await dossierEtape(emp, req.params.etape);
    res.json({ path: location, backend: isMinioBackend() ? 'minio' : 'local' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export { router as employeesRouter };
