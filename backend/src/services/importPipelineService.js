import fs from 'fs';
import path from 'path';
import { uploadDossierFile } from './dossierRhService.js';
import { createEmployee, getEmployeeById } from './employeeService.js';
import { mapFolderToCategory, parseEmployeeFolderName } from '../constants/importFolderMapping.js';
import { isAllowedExtension, getCategoryByKey } from '../constants/dossierCategories.js';
import { extractTextFromFile, truncateOcrText } from './documentReaderService.js';
import { parseDatesFromText } from './dateParser.js';
import { applyParcoursForEmployee } from './parcoursClassifierService.js';
import {
  createImportJob,
  updateImportJob,
  patchImportJobProgress,
  insertJobFile,
  insertSuggestion,
  getJobFiles,
  getImportJob,
  deleteImportJob,
} from '../db/importJobRepository.js';
import {
  enrichEmployeeFromOcr,
  flattenProposalToSuggestions,
  isLlmEnabled,
} from './llmEnrichmentService.js';
import { getCurrentFieldValue } from './importApplyService.js';
import { classifyFilesForEmployee } from './fileCategoryClassifierService.js';

const STAGING_CATEGORY = 'DOCUMENTS_ADMINISTRATIFS';

function resolveInitialCategory(folderName) {
  const mapped = mapFolderToCategory(folderName);
  if (mapped === null) return STAGING_CATEGORY;
  return getCategoryByKey(mapped) ? mapped : STAGING_CATEGORY;
}

/** Fichiers à la racine + sous-dossiers (aucun fichier ignoré pour extension valide). */
export function collectEmployeeFiles(folderPath) {
  const items = [];
  if (!fs.existsSync(folderPath)) return items;

  for (const name of fs.readdirSync(folderPath)) {
    const full = path.join(folderPath, name);
    const stat = fs.statSync(full);
    if (stat.isFile()) {
      if (isAllowedExtension(name)) {
        items.push({
          full,
          rel: name,
          initialCategoryKey: STAGING_CATEGORY,
          folderHint: null,
        });
      }
    } else if (stat.isDirectory()) {
      const initialCategoryKey = resolveInitialCategory(name);
      for (const file of walkFiles(path.join(folderPath, name))) {
        const base = path.basename(file.full);
        if (isAllowedExtension(base)) {
          items.push({
            full: file.full,
            rel: path.join(name, file.rel),
            initialCategoryKey,
            folderHint: name,
          });
        }
      }
    }
  }
  return items;
}

function walkFiles(dir, base = dir) {
  const entries = [];
  if (!fs.existsSync(dir)) return entries;
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      entries.push(...walkFiles(full, base));
    } else if (stat.isFile()) {
      entries.push({ full, rel: path.relative(base, full), size: stat.size });
    }
  }
  return entries;
}

function createEmptyStats() {
  return {
    folders: 0,
    filesScanned: 0,
    filesUploaded: 0,
    filesSkipped: 0,
    ocrOk: 0,
    suggestions: 0,
    errors: [],
    debugLog: [],
    progress: null,
    meta: null,
  };
}

function getImportTempRoot(jobId) {
  return path.join(process.cwd(), 'data', 'tmp', `import-${jobId}`);
}

function cleanupMulterFiles(files) {
  const tmpDir = path.join(process.cwd(), 'data', 'tmp');
  for (const file of files) {
    if (file.path && file.path.startsWith(tmpDir)) {
      try {
        fs.unlinkSync(file.path);
      } catch {
        /* ignore */
      }
    }
  }
}

export async function reportProgress(jobId, { phase, percent, message, current, total }) {
  await patchImportJobProgress(jobId, {
    progress: { phase, percent, message, current, total },
    debugEntry: { phase, message, percent },
  });
}

async function resolveEmployee(folderName, employeeIdOverride, dryRun) {
  if (employeeIdOverride) {
    const emp = await getEmployeeById(employeeIdOverride);
    if (!emp) throw new Error(`Employé ${employeeIdOverride} introuvable`);
    return emp;
  }
  const parsed = parseEmployeeFolderName(folderName);
  if (parsed.id) {
    const emp = await getEmployeeById(parsed.id);
    if (emp) return emp;
  }
  if (dryRun) {
    return {
      id: null,
      prenom: parsed.prenom,
      nom: parsed.nom,
      poste: '—',
      nationalite: '—',
      _dryRun: true,
    };
  }
  return createEmployee({
    nom: parsed.nom,
    prenom: parsed.prenom,
    poste: '—',
    nationalite: '—',
  });
}

async function ocrAndAnalyzeFile(filePath) {
  try {
    const { text, method } = await extractTextFromFile(filePath);
    const parsed = parseDatesFromText(text);
    const hasText = text.trim().length > 0;
    return {
      ocrText: text,
      ocrMethod: method,
      ocrStatus: hasText ? 'OK' : 'EMPTY',
      ocrError: null,
      extractedMeta: {
        confidence: parsed.confidence,
        message: parsed.dateDelivrance || parsed.dateExpiration
          ? 'Dates détectées automatiquement'
          : (hasText ? 'Texte extrait' : 'Aucun texte lisible'),
        textPreview: text.slice(0, 300).replace(/\s+/g, ' ').trim(),
      },
      dateDelivrance: parsed.dateDelivrance || null,
      dateExpiration: parsed.dateExpiration || null,
    };
  } catch (err) {
    return {
      ocrText: '',
      ocrMethod: 'error',
      ocrStatus: 'ERROR',
      ocrError: err.message,
      extractedMeta: null,
      dateDelivrance: null,
      dateExpiration: null,
    };
  }
}

export function detectEmployeeFolderRoot(tempRoot, { folderNameHint } = {}) {
  if (!fs.existsSync(tempRoot)) {
    throw new Error('Dossier temporaire introuvable');
  }

  const entries = fs.readdirSync(tempRoot).filter((name) => {
    const full = path.join(tempRoot, name);
    return fs.statSync(full).isDirectory();
  });

  if (entries.length === 0) {
    const hasFiles = fs.readdirSync(tempRoot).some((name) => {
      const full = path.join(tempRoot, name);
      return fs.statSync(full).isFile() && isAllowedExtension(name);
    });
    if (hasFiles) {
      return {
        folderPath: tempRoot,
        folderName: folderNameHint || path.basename(tempRoot),
      };
    }
    throw new Error('Aucun fichier dans le dossier uploadé');
  }

  if (entries.length === 1) {
    const name = entries[0];
    return { folderPath: path.join(tempRoot, name), folderName: name };
  }

  const allCategories = entries.every((e) => mapFolderToCategory(e) != null);
  if (allCategories) {
    return {
      folderPath: tempRoot,
      folderName: folderNameHint || path.basename(tempRoot),
    };
  }

  const name = entries[0];
  return { folderPath: path.join(tempRoot, name), folderName: name };
}

function countProcessableFiles(folderPath) {
  return collectEmployeeFiles(folderPath).length;
}

export async function processEmployeeFolder({
  folderPath,
  folderName,
  employeeIdOverride = null,
  job,
  dryRun,
  stats,
  employeeFileGroups,
  onOcrProgress = null,
  ocrTotal = 0,
}) {
  let emp;
  try {
    emp = await resolveEmployee(folderName, employeeIdOverride, dryRun);
  } catch (err) {
    stats.errors.push({ folder: folderName, error: err.message });
    return null;
  }

  const collected = collectEmployeeFiles(folderPath);
  let ocrCurrent = 0;

  for (const file of collected) {
    const base = path.basename(file.full);
    const categoryKey = file.initialCategoryKey;
    stats.filesScanned += 1;

    try {
      ocrCurrent += 1;
      if (onOcrProgress) {
        const pct = ocrTotal > 0
          ? 30 + Math.round((ocrCurrent / ocrTotal) * 50)
          : 40;
        await onOcrProgress({
          current: ocrCurrent,
          total: ocrTotal,
          percent: pct,
          message: `OCR ${base} (${categoryKey})`,
        });
      }

      if (!dryRun && emp.id) {
        const result = await uploadDossierFile(emp.id, categoryKey, file.full, base);
        if (result.error) throw new Error(result.error);
        stats.filesUploaded += 1;
      }

      const ocr = await ocrAndAnalyzeFile(file.full);
      if (ocr.ocrStatus === 'OK') stats.ocrOk += 1;

      const fileRow = await insertJobFile({
        jobId: job.id,
        employeeId: emp.id,
        folderName,
        categoryKey,
        filename: base,
        filePath: file.full,
        ocrText: truncateOcrText(ocr.ocrText),
        ocrMethod: ocr.ocrMethod,
        ocrStatus: ocr.ocrStatus,
        ocrError: ocr.ocrError,
        extractedMeta: {
          ...(ocr.extractedMeta || {}),
          folderHint: file.folderHint,
          initialCategoryKey: categoryKey,
        },
        dateDelivrance: ocr.dateDelivrance,
        dateExpiration: ocr.dateExpiration,
      });

      if (emp.id) {
        const key = emp.id;
        if (!employeeFileGroups.has(key)) {
          employeeFileGroups.set(key, { emp, folder: folderName, files: [] });
        }
        employeeFileGroups.get(key).files.push(fileRow);
      } else if (dryRun) {
        const key = `dry:${folderName}`;
        if (!employeeFileGroups.has(key)) {
          employeeFileGroups.set(key, { emp, folder: folderName, files: [], dryRun: true });
        }
        employeeFileGroups.get(key).files.push(fileRow);
      }
    } catch (err) {
      stats.errors.push({ folder: folderName, file: file.rel, error: err.message });
    }
  }

  stats.folders += 1;
  stats.meta = { ...(stats.meta || {}), folderName, folderPath };
  return { emp, folder: folderName };
}

async function runFileClassification({
  employeeFileGroups,
  job,
  skipLlm,
  stats,
  warnings,
  onProgress = null,
}) {
  if (onProgress) {
    await onProgress({ phase: 'classify', percent: 82, message: 'Classification des documents…' });
  }

  for (const [, group] of employeeFileGroups) {
    if (group.dryRun || !group.emp?.id) continue;

    const fileEntries = group.files.map((f) => ({
      filename: f.filename,
      categoryKey: f.category_key,
      folderHint: f.extracted_meta?.folderHint || null,
      ocrText: f.ocr_text,
    }));

    const { classifications, warnings: classWarnings } = await classifyFilesForEmployee({
      fileEntries,
      skipLlm,
    });
    warnings.push(...classWarnings);

    for (const c of classifications) {
      await insertSuggestion({
        jobId: job.id,
        employeeId: group.emp.id,
        fieldPath: 'dossier.fileCategory',
        suggestedValue: c.categoryKey,
        currentValue: c.initialCategoryKey || fileEntries.find((f) => f.filename === c.filename)?.categoryKey,
        confidence: c.confidence,
        sourceFile: c.filename,
        reason: c.reason,
      });
      stats.suggestions += 1;
    }
  }
}

async function runLlmEnrichment({
  employeeFileGroups,
  job,
  skipLlm,
  dryRun,
  stats,
  warnings,
  onProgress = null,
}) {
  if (!skipLlm && !isLlmEnabled()) {
    warnings.push('LLM désactivé — suggestions non générées');
  }

  if (onProgress) {
    await onProgress({ phase: 'llm', percent: 85, message: 'Enrichissement ChatGPT…' });
  }

  for (const [, group] of employeeFileGroups) {
    if (group.dryRun || !group.emp?.id) {
      warnings.push(`Dossier ${group.folder}: enrichissement LLM ignoré sans employé`);
      continue;
    }

    if (skipLlm) continue;

    const fileEntries = group.files.map((f) => ({
      categoryKey: f.category_key,
      filename: f.filename,
      ocrText: f.ocr_text,
      ocrMethod: f.ocr_method,
      extractedMeta: f.extracted_meta,
      dateDelivrance: f.date_delivrance,
      dateExpiration: f.date_expiration,
    }));

    const { proposal, warnings: llmWarnings, skipped } = await enrichEmployeeFromOcr({
      folderName: group.folder,
      employeeHint: { prenom: group.emp.prenom, nom: group.emp.nom },
      fileEntries,
    });

    warnings.push(...llmWarnings);

    if (skipped || !proposal) continue;

    const empFull = await getEmployeeById(group.emp.id);
    const getCurrent = (fieldPath) => {
      const v = getCurrentFieldValue(empFull, fieldPath);
      return v == null ? null : String(v);
    };

    const rows = flattenProposalToSuggestions(proposal, group.emp.id, job.id, getCurrent);
    for (const row of rows) {
      await insertSuggestion(row);
      stats.suggestions += 1;
    }
  }
}

export async function stageUploadJob({
  files = [],
  paths = [],
  employeeId = null,
  skipLlm = false,
  createdBy = null,
}) {
  if (!files.length) {
    throw new Error('Aucun fichier reçu');
  }

  const stats = createEmptyStats();
  stats.meta = {
    employeeId: employeeId || null,
    skipLlm: Boolean(skipLlm),
    fileCount: files.length,
  };
  stats.progress = { phase: 'staging', percent: 10, message: 'Enregistrement des fichiers…' };

  const job = await createImportJob({
    source: 'UPLOAD',
    dryRun: false,
    rootPath: 'upload',
    createdBy,
  });

  const tempRoot = getImportTempRoot(job.id);
  fs.mkdirSync(tempRoot, { recursive: true });

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const relPath = (paths[i] || file.originalname || file.name || `file-${i}`)
      .replace(/\\/g, '/');
    const dest = path.join(tempRoot, ...relPath.split('/').filter(Boolean));
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const src = file.path || file.full;
    if (!src) throw new Error(`Fichier ${i} sans chemin source`);
    fs.copyFileSync(src, dest);
  }

  cleanupMulterFiles(files);

  await updateImportJob(job.id, { status: 'RUNNING', stats, warnings: [] });

  return { jobId: job.id, status: 'RUNNING' };
}

export async function executeUploadJob(jobId) {
  const job = await getImportJob(jobId);
  if (!job) throw new Error(`Job ${jobId} introuvable`);

  const stats = createEmptyStats();
  const existingStats = typeof job.stats === 'object' ? job.stats : {};
  const meta = existingStats.meta || {};
  const employeeId = meta.employeeId || null;
  const skipLlm = meta.skipLlm === true;
  const tempRoot = getImportTempRoot(jobId);
  const warnings = [];
  const employeeFileGroups = new Map();

  try {
    if (!fs.existsSync(tempRoot)) {
      throw new Error('Dossier temporaire introuvable — relancez l\'upload');
    }

    await reportProgress(jobId, {
      phase: 'scanning',
      percent: 25,
      message: 'Analyse de la structure du dossier…',
    });

    let folderNameHint = null;
    if (employeeId) {
      const emp = await getEmployeeById(employeeId);
      if (emp) folderNameHint = `${emp.prenom} ${emp.nom}`;
    }

    const { folderPath, folderName } = detectEmployeeFolderRoot(tempRoot, { folderNameHint });
    stats.meta = { ...meta, folderName, folderPath };

    const ocrTotal = countProcessableFiles(folderPath);
    await reportProgress(jobId, {
      phase: 'scanning',
      percent: 28,
      message: ocrTotal > 0
        ? `${ocrTotal} fichier(s) à traiter dans ${folderName}`
        : `Aucun fichier valide — vérifiez les sous-dossiers CONTRAT, CV, etc.`,
      current: 0,
      total: ocrTotal,
    });

    const onOcrProgress = async ({ current, total, percent, message }) => {
      stats.filesScanned = current;
      await patchImportJobProgress(jobId, {
        progress: { phase: 'ocr', percent, message, current, total },
        debugEntry: { phase: 'ocr', message, percent },
        statsPatch: { ...stats },
      });
    };

    await processEmployeeFolder({
      folderPath,
      folderName,
      employeeIdOverride: employeeId,
      job,
      dryRun: false,
      stats,
      employeeFileGroups,
      onOcrProgress,
      ocrTotal,
    });

    for (const [, group] of employeeFileGroups) {
      if (!group.emp?.id) continue;
      await applyParcoursForEmployee({
        emp: group.emp,
        files: group.files,
        jobId: job.id,
        stats,
        warnings,
      });
    }

    await runFileClassification({
      employeeFileGroups,
      job,
      skipLlm,
      stats,
      warnings,
      onProgress: (p) => reportProgress(jobId, p),
    });

    await runLlmEnrichment({
      employeeFileGroups,
      job,
      skipLlm,
      dryRun: false,
      stats,
      warnings,
      onProgress: (p) => reportProgress(jobId, p),
    });

    stats.progress = { phase: 'done', percent: 100, message: 'Import terminé' };
    await updateImportJob(jobId, { status: 'PENDING_REVIEW', stats, warnings });

    await reportProgress(jobId, {
      phase: 'done',
      percent: 100,
      message: `Terminé — ${stats.filesUploaded} fichier(s), ${stats.suggestions} suggestion(s)`,
    });
  } catch (err) {
    stats.error = err.message;
    stats.progress = { phase: 'failed', percent: 100, message: err.message };
    await patchImportJobProgress(jobId, {
      progress: stats.progress,
      debugEntry: { phase: 'failed', message: err.message },
      statsPatch: stats,
      warnings,
    });
    await updateImportJob(jobId, { status: 'FAILED', stats, warnings });
    throw err;
  } finally {
    try {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }

  return { job: await getImportJob(jobId), stats, warnings };
}

export async function runImportPipeline({
  root,
  dryRun = false,
  limit = null,
  employeeId = null,
  skipLlm = false,
  jobId = null,
  createdBy = null,
}) {
  const uncRoot = root || process.env.UNC_DOSSIERS_ROOT;
  if (!uncRoot) {
    throw new Error('UNC_DOSSIERS_ROOT non défini');
  }

  const dryRunEffective = dryRun || process.env.IMPORT_DRY_RUN === 'true';
  const warnings = [];

  let job;
  if (jobId) {
    job = await getImportJob(jobId);
    if (!job) throw new Error(`Job ${jobId} introuvable`);
  } else {
    job = await createImportJob({
      dryRun: dryRunEffective,
      rootPath: uncRoot,
      createdBy,
    });
  }

  const stats = createEmptyStats();
  const employeeFileGroups = new Map();

  const topFolders = fs.readdirSync(uncRoot).filter((d) => {
    const full = path.join(uncRoot, d);
    return fs.statSync(full).isDirectory();
  });

  let folderCount = 0;
  for (const folder of topFolders) {
    if (limit && folderCount >= limit) break;
    const folderPath = path.join(uncRoot, folder);
    await processEmployeeFolder({
      folderPath,
      folderName: folder,
      employeeIdOverride: employeeId,
      job,
      dryRun: dryRunEffective,
      stats,
      employeeFileGroups,
    });
    folderCount += 1;
  }

  for (const [, group] of employeeFileGroups) {
    if (!group.emp?.id || group.dryRun) continue;
    await applyParcoursForEmployee({
      emp: group.emp,
      files: group.files,
      jobId: job.id,
      stats,
      warnings,
    });
  }

  await runFileClassification({
    employeeFileGroups,
    job,
    skipLlm,
    stats,
    warnings,
  });

  await runLlmEnrichment({
    employeeFileGroups,
    job,
    skipLlm,
    dryRun: dryRunEffective,
    stats,
    warnings,
  });

  await updateImportJob(job.id, { status: 'PENDING_REVIEW', stats, warnings });

  return { job: await getImportJob(job.id), stats, warnings };
}

/** @deprecated Utiliser stageUploadJob + executeUploadJob */
export async function runImportPipelineFromUpload(opts) {
  const { jobId } = await stageUploadJob(opts);
  return executeUploadJob(jobId);
}

export async function getJobDetail(jobId) {
  const job = await getImportJob(jobId);
  if (!job) return null;
  const files = await getJobFiles(jobId);
  return { ...job, files };
}

export function buildJobStatusPayload(job) {
  const stats = typeof job.stats === 'object' ? job.stats : {};
  return {
    id: job.id,
    status: job.status,
    progress: stats.progress || null,
    statsSummary: {
      filesScanned: stats.filesScanned || 0,
      filesSkipped: stats.filesSkipped || 0,
      filesUploaded: stats.filesUploaded || 0,
      suggestions: stats.suggestions || 0,
      errors: Array.isArray(stats.errors) ? stats.errors.length : 0,
    },
  };
}

export async function deleteImportJobById(jobId) {
  const job = await getImportJob(jobId);
  if (!job) return { error: 'Lot introuvable', status: 404 };
  if (job.status === 'RUNNING') {
    return { error: 'Import en cours — impossible de supprimer ce lot', status: 409 };
  }

  const tempRoot = getImportTempRoot(jobId);
  try {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  } catch {
    /* ignore */
  }

  const ok = await deleteImportJob(jobId);
  if (!ok) return { error: 'Lot introuvable', status: 404 };
  return { success: true };
}
