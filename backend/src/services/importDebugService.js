import { getImportJob, getJobFiles, getDistinctEmployeesInJob } from '../db/importJobRepository.js';
import { isLlmEnabled } from './llmEnrichmentService.js';

function parseStats(job) {
  if (!job?.stats) return {};
  return typeof job.stats === 'object' ? job.stats : {};
}

function parseWarnings(job) {
  if (!job?.warnings) return [];
  return Array.isArray(job.warnings) ? job.warnings : [];
}

export function buildImportDebugReport(job, files = [], employeeIds = []) {
  const stats = parseStats(job);
  const warnings = parseWarnings(job);
  const errors = Array.isArray(stats.errors) ? stats.errors : [];
  const blockers = [];

  if (stats.filesScanned === 0 && stats.filesSkipped === 0) {
    blockers.push('Aucun fichier scanné — structure attendue : DossierEmploye/CONTRAT/fichier.pdf');
  }
  if (stats.filesSkipped > 0 && stats.filesUploaded === 0 && stats.filesScanned === stats.filesSkipped) {
    blockers.push('Tous les fichiers ont été ignorés (extension non supportée : utilisez .pdf, .jpg, .docx, etc.)');
  }
  if (employeeIds.length === 0 && job.status !== 'RUNNING') {
    blockers.push('Aucun employé lié au job — sélectionnez un employé ou vérifiez le nom du dossier');
  }
  if (!isLlmEnabled()) {
    blockers.push('LLM désactivé ou OPENAI_API_KEY absente — pas de suggestions ChatGPT');
  }
  if (stats.suggestions === 0 && employeeIds.length > 0 && isLlmEnabled() && job.status === 'PENDING_REVIEW') {
    blockers.push('Aucune suggestion générée — OCR vide ou documents illisibles');
  }
  if (stats.error) {
    blockers.push(stats.error);
  }
  if (job.dry_run) {
    blockers.push('Job en dry-run (ancien import) — relancez avec Lancer l\'importation');
  }

  let health = 'ok';
  if (job.status === 'FAILED' || blockers.some((b) => b.includes('Aucun fichier'))) {
    health = 'blocked';
  } else if (warnings.length > 0 || blockers.length > 0) {
    health = 'warning';
  }

  return {
    job: {
      id: job.id,
      source: job.source,
      status: job.status,
      dry_run: job.dry_run,
      created_at: job.created_at,
      updated_at: job.updated_at,
    },
    stats,
    warnings,
    debugLog: stats.debugLog || [],
    errors,
    files: files.map((f) => ({
      id: f.id,
      filename: f.filename,
      categoryKey: f.category_key,
      ocrStatus: f.ocr_status,
      ocrMethod: f.ocr_method,
      ocrError: f.ocr_error || null,
      dateDelivrance: f.date_delivrance || null,
      dateExpiration: f.date_expiration || null,
      extractedMeta: f.extracted_meta || null,
      employeeId: f.employee_id,
    })),
    employeeIds,
    checks: {
      openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
      llmEnabled: isLlmEnabled(),
      importDryRunEnv: process.env.IMPORT_DRY_RUN === 'true',
      folderDetected: Boolean(stats.meta?.folderName),
      folderName: stats.meta?.folderName || null,
      parcours: stats.parcours || null,
      parcoursReason: stats.parcoursReason || null,
      blockers,
      health,
    },
  };
}

export async function getImportDebugReport(jobId) {
  const job = await getImportJob(jobId);
  if (!job) return null;
  const [files, employeeIds] = await Promise.all([
    getJobFiles(jobId),
    getDistinctEmployeesInJob(jobId),
  ]);
  return buildImportDebugReport(job, files, employeeIds);
}
