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
  enrichCommentFromFile,
} from '../services/employeeService.js';
import {
  listerDocuments,
  getDocumentPath,
  copierDocument,
  dossierEtape,
} from '../services/storageService.js';
import { creerMailRelance } from '../services/relanceService.js';
const router = Router();
const upload = multer({ dest: path.join(process.cwd(), 'data', 'tmp') });

router.get('/', async (req, res) => {
  try {
    const employees = await listEmployees(req.query.q, req.query.parcours);
    res.json(employees);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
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

router.post('/', async (req, res) => {
  try {
    const emp = await createEmployee(req.body);
    res.status(201).json(emp);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const emp = await updateEmployee(req.params.id, req.body);
    if (!emp) return res.status(404).json({ error: 'Employé introuvable' });
    res.json(emp);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const ok = await deleteEmployee(req.params.id);
    if (!ok) return res.status(404).json({ error: 'Employé introuvable' });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/etape-courante', async (req, res) => {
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

router.patch('/:id/etapes/:key', async (req, res) => {
  try {
    const result = await updateEtape(req.params.id, req.params.key, req.body);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/documents/:etape', async (req, res) => {
  try {
    const emp = await getEmployeeById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Employé introuvable' });
    const docs = listerDocuments(emp, req.params.etape);
    res.json(docs.map((d) => ({ name: d.name })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/documents/:etape', upload.array('files'), async (req, res) => {
  try {
    const emp = await getEmployeeById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Employé introuvable' });

    const files = req.files || [];
    const saved = [];
    for (const f of files) {
      const dest = copierDocument(emp, req.params.etape, f.path, f.originalname);
      saved.push(path.basename(dest));
      try { fs.unlinkSync(f.path); } catch { /* ignore */ }
    }

    res.json({ success: true, files: saved });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/documents/:etape/:filename', async (req, res) => {
  try {
    const emp = await getEmployeeById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Employé introuvable' });
    const filePath = getDocumentPath(emp, req.params.etape, req.params.filename);
    res.sendFile(path.resolve(filePath));
  } catch (err) {
    console.error(err);
    res.status(404).json({ error: err.message });
  }
});

router.post('/:id/relance/:etape', async (req, res) => {
  try {
    const { etape } = req.params;
    if (etape !== 'RELANCE_1' && etape !== 'RELANCE_2') {
      return res.status(400).json({ error: 'Relance autorisée uniquement sur RELANCE_1 ou RELANCE_2' });
    }
    const emp = await getEmployeeById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Employé introuvable' });

    const emlPath = creerMailRelance(emp, etape);
    res.download(emlPath, 'relance_AT.eml');
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/dossier/:etape', async (req, res) => {
  try {
    const emp = await getEmployeeById(req.params.id);
    if (!emp) return res.status(404).json({ error: 'Employé introuvable' });
    const dir = dossierEtape(emp, req.params.etape);
    res.json({ path: dir });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export { router as employeesRouter };
