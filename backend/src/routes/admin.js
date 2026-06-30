import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { requireAdmin } from '../middleware/auth.js';
import {
  runImportPipeline,
  stageUploadJob,
  executeUploadJob,
  getJobDetail,
  buildJobStatusPayload,
  deleteImportJobById,
} from '../services/importPipelineService.js';
import { getImportDebugReport } from '../services/importDebugService.js';
import { applyAcceptedSuggestions, getCurrentFieldValue } from '../services/importApplyService.js';
import {
  listImportJobs,
  getImportJob,
  getSuggestions,
  getDistinctEmployeesInJob,
  getEmployeesInJob,
  getEmployeesByJobIds,
  getJobFiles,
} from '../db/importJobRepository.js';
import { getEmployeeById } from '../services/employeeService.js';

const router = Router();
const upload = multer({
  dest: path.join(process.cwd(), 'data', 'tmp'),
  limits: { fileSize: 100 * 1024 * 1024, files: 500 },
});

router.post('/import/upload', requireAdmin, upload.array('files'), async (req, res) => {
  try {
    const files = req.files || [];
    if (!files.length) {
      return res.status(400).json({ error: 'Aucun fichier reçu' });
    }

    const paths = Array.isArray(req.body.paths) ? req.body.paths : [req.body.paths].filter(Boolean);
    const employeeId = req.body.employeeId ? Number(req.body.employeeId) : null;

    const { jobId, status } = await stageUploadJob({
      files,
      paths,
      employeeId: Number.isFinite(employeeId) ? employeeId : null,
      skipLlm: false,
      createdBy: req.user?.id ?? null,
    });

    res.json({ jobId, status });

    executeUploadJob(jobId).catch((err) => {
      console.error(`Import job ${jobId} failed:`, err);
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/import/pipeline', requireAdmin, async (req, res) => {
  try {
    if (!process.env.UNC_DOSSIERS_ROOT) {
      return res.status(400).json({ error: 'UNC_DOSSIERS_ROOT non configuré' });
    }
    const result = await runImportPipeline({
      dryRun: req.body?.dryRun === true,
      limit: req.body?.limit ?? null,
      employeeId: req.body?.employeeId ?? null,
      skipLlm: req.body?.skipLlm === true,
      createdBy: req.user?.id ?? null,
    });
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/import/unc', requireAdmin, async (req, res) => {
  try {
    if (!process.env.UNC_DOSSIERS_ROOT) {
      return res.status(400).json({ error: 'UNC_DOSSIERS_ROOT non configuré' });
    }
    const result = await runImportPipeline({
      dryRun: req.body?.dryRun !== false,
      limit: req.body?.limit ?? null,
      skipLlm: true,
      createdBy: req.user?.id ?? null,
    });
    res.json({ success: true, ...result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/import/jobs', requireAdmin, async (req, res) => {
  try {
    const jobs = await listImportJobs(Number(req.query.limit) || 50);
    const jobIds = jobs.map((j) => j.id);
    const employeesByJob = await getEmployeesByJobIds(jobIds);
    const enriched = jobs.map((j) => ({
      ...j,
      employees: employeesByJob[j.id] || [],
    }));
    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/import/jobs/:id', requireAdmin, async (req, res) => {
  try {
    const job = await getJobDetail(Number(req.params.id));
    if (!job) return res.status(404).json({ error: 'Job introuvable' });
    const [employeeIds, employees] = await Promise.all([
      getDistinctEmployeesInJob(job.id),
      getEmployeesInJob(job.id),
    ]);
    res.json({ ...job, employeeIds, employees });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/import/jobs/:id', requireAdmin, async (req, res) => {
  try {
    const result = await deleteImportJobById(Number(req.params.id));
    if (result.error) return res.status(result.status || 400).json({ error: result.error });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/import/jobs/:id/status', requireAdmin, async (req, res) => {
  try {
    const job = await getImportJob(Number(req.params.id));
    if (!job) return res.status(404).json({ error: 'Job introuvable' });
    res.json(buildJobStatusPayload(job));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/import/jobs/:id/debug', requireAdmin, async (req, res) => {
  try {
    const report = await getImportDebugReport(Number(req.params.id));
    if (!report) return res.status(404).json({ error: 'Job introuvable' });
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/import/jobs/:id/employees/:empId/suggestions', requireAdmin, async (req, res) => {
  try {
    const jobId = Number(req.params.id);
    const employeeId = Number(req.params.empId);
    const [job, employee, suggestions, jobFiles] = await Promise.all([
      getImportJob(jobId),
      getEmployeeById(employeeId),
      getSuggestions(jobId, employeeId),
      getJobFiles(jobId, employeeId),
    ]);
    if (!job) return res.status(404).json({ error: 'Job introuvable' });
    if (!employee) return res.status(404).json({ error: 'Employé introuvable' });

    const enriched = suggestions.map((s) => ({
      ...s,
      currentValueLive: getCurrentFieldValue(employee, s.field_path),
    }));

    res.json({ job, employee, suggestions: enriched, jobFiles });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/import/jobs/:id/employees/:empId/apply', requireAdmin, async (req, res) => {
  try {
    const result = await applyAcceptedSuggestions(
      Number(req.params.id),
      Number(req.params.empId),
      req.body?.reviews || [],
      req.user?.id ?? null,
    );
    if (result.error) return res.status(result.status || 400).json({ error: result.error });
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export { router as adminRouter };
