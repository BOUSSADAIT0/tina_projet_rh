import OpenAI from 'openai';
import { NATIONALITES, ETAPE_KEYS } from '../constants/etapes.js';
import { DOCUMENT_KEYS } from '../constants/documents.js';
import { buildLlmContextHints } from '../constants/documentExtractionRules.js';

const DEPARTMENTS = ['DEPT_RH', 'DEPT_BTP', 'DEPT_FIN', 'DEPT_IT', 'DEPT_COM'];

function isLlmEnabled() {
  if (process.env.IMPORT_LLM_ENABLED === 'false') return false;
  return Boolean(process.env.OPENAI_API_KEY);
}

function getClient() {
  if (!process.env.OPENAI_API_KEY) return null;
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

function buildSystemPrompt() {
  return `Tu es un assistant RH pour l'entreprise A3S (BTP).
À partir de textes OCR de dossiers salariés, propose des valeurs structurées en JSON.
Règles:
- nationalite: uniquement parmi ${JSON.stringify(NATIONALITES)} ou null si incertain
- departmentId: parmi ${JSON.stringify(DEPARTMENTS)} ou null
- dates au format ISO YYYY-MM-DD ou null
- workflow.stepsDone: sous-ensemble de ${JSON.stringify(ETAPE_KEYS)} — suggestion prudente uniquement
- workflow.suggestedEtapeCourante: une clé parmi ${JSON.stringify(ETAPE_KEYS)}
- documents: clés possibles ${JSON.stringify(DOCUMENT_KEYS)}
- dossierStatus: EN_COURS, COMPLET ou SORTI
- confidence: high, medium ou low
- warnings: liste de chaînes si données ambiguës
Ne invente pas de numéros de documents si absents du texte.`;
}

function buildUserPrompt({ folderName, employeeHint, fileEntries, categoryHints }) {
  const docs = fileEntries.map((f) => ({
    category: f.categoryKey,
    filename: f.filename,
    method: f.ocrMethod,
    text: (f.ocrText || '').slice(0, 4000),
    extractedMeta: f.extractedMeta || null,
    dateDelivrance: f.dateDelivrance || null,
    dateExpiration: f.dateExpiration || null,
  }));

  return JSON.stringify({
    folderName,
    employeeHint,
    categoryHints,
    documents: docs,
    outputSchema: {
      employee: {
        prenom: 'string|null',
        nom: 'string|null',
        poste: 'string|null',
        nationalite: 'string|null',
        dateNaissance: 'YYYY-MM-DD|null',
        hireDate: 'YYYY-MM-DD|null',
        departmentId: 'string|null',
      },
      titulaire: {
        dateEmbauche: 'YYYY-MM-DD|null',
        typeContrat: 'CDI|CDD|INTERIM|null',
        permisRequis: 'boolean|null',
        typePieceIdentite: 'TITRE_SEJOUR|CNI|PASSEPORT|null',
      },
      documents: 'Record<docKey, { dateDelivrance, dateExpiration }>',
      workflow: { suggestedEtapeCourante: 'string', stepsDone: ['string'] },
      dossierStatus: 'EN_COURS|COMPLET|SORTI',
      confidence: 'high|medium|low',
      warnings: ['string'],
    },
  }, null, 2);
}

function normalizeNationalite(value, warnings) {
  if (!value) return null;
  const match = NATIONALITES.find(
    (n) => n.toLowerCase() === String(value).toLowerCase(),
  );
  if (!match) {
    warnings.push(`Nationalité non reconnue: ${value}`);
    return null;
  }
  return match;
}

export function flattenProposalToSuggestions(proposal, employeeId, jobId, getCurrentValue) {
  const rows = [];
  const conf = proposal.confidence || 'medium';

  const add = (fieldPath, suggestedValue, sourceFile, reason) => {
    if (suggestedValue === null || suggestedValue === undefined || suggestedValue === '') return;
    rows.push({
      jobId,
      employeeId,
      fieldPath,
      suggestedValue: typeof suggestedValue === 'boolean' ? String(suggestedValue) : suggestedValue,
      currentValue: getCurrentValue(fieldPath),
      confidence: conf,
      sourceFile: sourceFile || null,
      reason: reason || null,
    });
  };

  const emp = proposal.employee || {};
  add('employee.prenom', emp.prenom, null, 'Profil employé');
  add('employee.nom', emp.nom, null, 'Profil employé');
  add('employee.poste', emp.poste, null, 'Profil employé');
  add('employee.nationalite', emp.nationalite, null, 'Profil employé');
  add('employee.dateNaissance', emp.dateNaissance, null, 'Profil employé');
  add('employee.hireDate', emp.hireDate, null, 'Profil employé');
  add('employee.departmentId', emp.departmentId, null, 'Profil employé');
  add('employee.dossierStatus', proposal.dossierStatus, null, 'Complétude dossier');

  const tit = proposal.titulaire || {};
  add('titulaire.dateEmbauche', tit.dateEmbauche, null, 'Titulaire');
  add('titulaire.typeContrat', tit.typeContrat, null, 'Titulaire');
  add('titulaire.typePieceIdentite', tit.typePieceIdentite, null, 'Type pièce d\'identité');
  if (tit.permisRequis != null) {
    add('titulaire.permisRequis', tit.permisRequis, null, 'Titulaire');
  }

  for (const [docKey, doc] of Object.entries(proposal.documents || {})) {
    if (!doc) continue;
    add(`documents.${docKey}.dateDelivrance`, doc.dateDelivrance, null, `Document ${docKey}`);
    add(`documents.${docKey}.dateExpiration`, doc.dateExpiration, null, `Document ${docKey}`);
  }

  const wf = proposal.workflow || {};
  add('workflow.suggestedEtapeCourante', wf.suggestedEtapeCourante, null, 'Workflow suggéré');
  for (const step of wf.stepsDone || []) {
    if (ETAPE_KEYS.includes(step)) {
      add(`workflow.${step}.done`, true, null, `Étape ${step} suggérée comme validée`);
    }
  }

  return rows;
}

export async function enrichEmployeeFromOcr({ folderName, employeeHint, fileEntries }) {
  if (!isLlmEnabled()) {
    return {
      proposal: null,
      warnings: ['OPENAI_API_KEY absent ou IMPORT_LLM_ENABLED=false — enrichissement LLM ignoré'],
      skipped: true,
    };
  }

  const client = getClient();
  const categoryHints = buildLlmContextHints(fileEntries);
  const userContent = buildUserPrompt({ folderName, employeeHint, fileEntries, categoryHints });

  try {
    const response = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      max_tokens: Number(process.env.OPENAI_MAX_TOKENS || 2000),
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: buildSystemPrompt() },
        { role: 'user', content: userContent },
      ],
    });

    const raw = response.choices[0]?.message?.content || '{}';
    const proposal = JSON.parse(raw);
    const warnings = [...(proposal.warnings || [])];

    if (proposal.employee?.nationalite) {
      proposal.employee.nationalite = normalizeNationalite(proposal.employee.nationalite, warnings);
    }

    if (proposal.employee?.departmentId && !DEPARTMENTS.includes(proposal.employee.departmentId)) {
      warnings.push(`Département invalide: ${proposal.employee.departmentId}`);
      proposal.employee.departmentId = null;
    }

    return { proposal, warnings, skipped: false };
  } catch (err) {
    return {
      proposal: null,
      warnings: [`Erreur OpenAI: ${err.message}`],
      skipped: true,
    };
  }
}

export { isLlmEnabled };
