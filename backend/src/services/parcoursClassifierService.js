import { initTitulaire } from './titulaireService.js';
import { updateEmployee, updateEtape } from './employeeService.js';
import { insertSuggestion } from '../db/importJobRepository.js';
import { IDENTITY_DOC_KEYS } from '../constants/documents.js';

const IDENTITY_CATEGORIES = ['AUTORISATION_TRAVAIL', 'CNI', 'PASSEPORT'];

const IDENTITY_FILENAME_RE = /titre|sejour|séjour|recepisse|récépissé|autoris|cni|carte.?ident|identite|identité|passeport|passport/i;

const CATEGORY_TO_IDENTITY_TYPE = {
  AUTORISATION_TRAVAIL: 'TITRE_SEJOUR',
  CNI: 'CNI',
  PASSEPORT: 'PASSEPORT',
};

/**
 * @param {Array<{ category_key?: string, categoryKey?: string, filename?: string }>} files
 */
export function detectTypePieceIdentiteFromFiles(files) {
  const priority = ['AUTORISATION_TRAVAIL', 'CNI', 'PASSEPORT'];
  for (const cat of priority) {
    if ((files || []).some((f) => (f.category_key || f.categoryKey) === cat)) {
      return CATEGORY_TO_IDENTITY_TYPE[cat];
    }
  }

  const adminIdentity = (files || []).find((f) => {
    const cat = f.category_key || f.categoryKey;
    return cat === 'DOCUMENTS_ADMINISTRATIFS' && IDENTITY_FILENAME_RE.test(f.filename || '');
  });
  if (adminIdentity) {
    const name = adminIdentity.filename || '';
    if (/cni|carte.?ident/i.test(name)) return 'CNI';
    if (/passeport|passport/i.test(name)) return 'PASSEPORT';
    if (/titre|sejour|séjour|autoris/i.test(name)) return 'TITRE_SEJOUR';
  }

  for (const f of files || []) {
    if (IDENTITY_FILENAME_RE.test(f.filename || '')) {
      const name = f.filename || '';
      if (/cni|carte.?ident/i.test(name)) return 'CNI';
      if (/passeport|passport/i.test(name)) return 'PASSEPORT';
      return 'TITRE_SEJOUR';
    }
  }

  return 'TITRE_SEJOUR';
}

function hasIdentityDocument(files, categories) {
  if (IDENTITY_CATEGORIES.some((cat) => categories.has(cat))) return true;

  return (files || []).some((f) => {
    const cat = f.category_key || f.categoryKey;
    if (cat === 'DOCUMENTS_ADMINISTRATIFS' && IDENTITY_FILENAME_RE.test(f.filename || '')) {
      return true;
    }
    return IDENTITY_FILENAME_RE.test(f.filename || '');
  });
}

/**
 * @param {Array<{ category_key?: string, categoryKey?: string, filename?: string }>} files
 */
export function classifyParcoursFromFiles(files) {
  const categories = new Set(
    (files || []).map((f) => f.category_key || f.categoryKey).filter(Boolean),
  );
  const hasContract = categories.has('CONTRAT');
  const hasIdentity = hasIdentityDocument(files, categories);

  if (hasContract && hasIdentity) {
    const typePiece = detectTypePieceIdentiteFromFiles(files);
    const typeLabel = {
      TITRE_SEJOUR: 'titre de séjour / autorisation',
      CNI: 'CNI',
      PASSEPORT: 'passeport',
    }[typePiece] || 'pièce d\'identité';

    return {
      parcours: 'titulaire',
      reason: `Contrat et ${typeLabel} présents dans le dossier`,
      confidence: 'high',
      typePieceIdentite: typePiece,
    };
  }

  if (hasContract && !hasIdentity) {
    return {
      parcours: 'demarche',
      reason: 'Contrat présent sans pièce d\'identité (titre, CNI ou passeport)',
      confidence: 'high',
      typePieceIdentite: null,
    };
  }

  return {
    parcours: 'demarche',
    reason: 'Dossier incomplet (contrat et/ou pièce d\'identité manquants)',
    confidence: 'high',
    typePieceIdentite: null,
  };
}

export function computeParcoursFromEmployee(emp) {
  const titreDone = emp?.etapes?.TITRE_SEJOUR?.done === true;
  return titreDone ? 'titulaire' : 'demarche';
}

export async function applyParcoursForEmployee({ emp, files, jobId, stats, warnings }) {
  const classification = classifyParcoursFromFiles(files);
  stats.parcours = classification.parcours;
  stats.parcoursReason = classification.reason;

  if (classification.parcours === 'titulaire') {
    await updateEtape(emp.id, 'TITRE_SEJOUR', { done: true });
    await updateEmployee(emp.id, { status: 'ACTIVE' });
    const refreshed = { ...emp, etapes: { ...emp.etapes, TITRE_SEJOUR: { done: true } } };
    await initTitulaire(refreshed, {
      copyFiles: true,
      typePieceIdentite: classification.typePieceIdentite || 'TITRE_SEJOUR',
    });
    warnings.push(`Parcours titulaire : ${classification.reason}`);
  } else {
    warnings.push(`Parcours démarche : ${classification.reason}`);
  }

  if (classification.confidence !== 'high') {
    await insertSuggestion({
      jobId,
      employeeId: emp.id,
      fieldPath: 'workflow.TITRE_SEJOUR.done',
      suggestedValue: classification.parcours === 'titulaire' ? 'true' : 'false',
      currentValue: null,
      confidence: classification.confidence,
      sourceFile: null,
      reason: `Classification parcours : ${classification.reason}`,
    });
    stats.suggestions = (stats.suggestions || 0) + 1;
  }
}

export { IDENTITY_CATEGORIES, IDENTITY_DOC_KEYS };
