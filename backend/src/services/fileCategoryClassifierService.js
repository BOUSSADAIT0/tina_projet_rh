import OpenAI from 'openai';
import { DOSSIER_CATEGORIES } from '../constants/dossierCategories.js';
import { CATEGORY_RULES } from '../constants/documentExtractionRules.js';
import { isLlmEnabled } from './llmEnrichmentService.js';

const VALID_KEYS = new Set(DOSSIER_CATEGORIES.map((c) => c.key));

const FILENAME_PATTERNS = [
  { re: /\brib\b|iban|releve.?identite.?bancaire/i, categoryKey: 'RIB' },
  { re: /\bcni\b|carte.?ident|identite.?nationale/i, categoryKey: 'CNI' },
  { re: /passeport|passport/i, categoryKey: 'PASSEPORT' },
  { re: /titre.?sejour|titre.?de.?sejour|autoris.?travail|recepisse|récépissé/i, categoryKey: 'AUTORISATION_TRAVAIL' },
  { re: /contrat|cdi|cdd|embauche/i, categoryKey: 'CONTRAT' },
  { re: /\bcv\b|curriculum|resume/i, categoryKey: 'CV' },
  { re: /visite.?medic|aptitude/i, categoryKey: 'VISITE_MEDICALE' },
  { re: /carte.?btp|pro.?btp/i, categoryKey: 'CARTE_BTP' },
  { re: /\bcibtp\b|pro_btp/i, categoryKey: 'PRO_BTP_CIBTP' },
  { re: /cpam|carte.?vitale|assurance.?maladie/i, categoryKey: 'CPAM' },
  { re: /bulletin|salaire|paie/i, categoryKey: 'BULLETINS' },
  { re: /habilitation|caces/i, categoryKey: 'HABILITATION' },
  { re: /formation/i, categoryKey: 'FORMATIONS' },
  { re: /sanction|avertissement/i, categoryKey: 'SANCTIONS' },
  { re: /arret|arrêt|accident.?travail|\bat\b/i, categoryKey: 'MALADIE_AT' },
  { re: /correspondance|prefecture|france.?travail|relance/i, categoryKey: 'CORRESPONDANCES' },
];

function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function scoreCategory(categoryKey, filename, ocrText) {
  const rule = CATEGORY_RULES[categoryKey];
  if (!rule) return 0;
  const hay = normalizeText(`${filename} ${ocrText}`);
  let score = 0;
  for (const kw of rule.keywords || []) {
    const n = normalizeText(kw);
    if (n && hay.includes(n)) score += 3;
  }
  for (const { re, categoryKey: ck } of FILENAME_PATTERNS) {
    if (ck === categoryKey && re.test(filename)) score += 4;
  }
  return score;
}

export function classifyFileCategoryHeuristic({ filename, ocrText = '', initialCategoryKey = null }) {
  let bestKey = initialCategoryKey && VALID_KEYS.has(initialCategoryKey)
    ? initialCategoryKey
    : 'DOCUMENTS_ADMINISTRATIFS';
  let bestScore = 0;

  for (const { re, categoryKey } of FILENAME_PATTERNS) {
    if (re.test(filename || '')) {
      const s = scoreCategory(categoryKey, filename, ocrText) + 5;
      if (s > bestScore) {
        bestScore = s;
        bestKey = categoryKey;
      }
    }
  }

  for (const cat of DOSSIER_CATEGORIES) {
    const s = scoreCategory(cat.key, filename, ocrText);
    if (s > bestScore) {
      bestScore = s;
      bestKey = cat.key;
    }
  }

  const confidence = bestScore >= 6 ? 'medium' : (bestScore >= 3 ? 'low' : 'low');
  const reason = bestScore > 0
    ? `Heuristique OCR/nom (score ${bestScore})`
    : 'Aucun indice fort — documents administratifs par défaut';

  return { categoryKey: bestKey, confidence, reason };
}

function getClient() {
  if (!process.env.OPENAI_API_KEY) return null;
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

function buildClassifierSystemPrompt() {
  const keys = DOSSIER_CATEGORIES.map((c) => `${c.key} (${c.label})`).join(', ');
  return `Tu es un assistant RH pour classer des documents de dossiers salariés A3S (BTP).
Pour chaque fichier, choisis UNE categoryKey parmi: ${keys}.
Base-toi sur le nom de fichier et le texte OCR. Ne devine pas si le texte est vide — utilise le nom ou la catégorie initiale.
Réponds en JSON: { "classifications": [{ "filename", "categoryKey", "confidence": "high"|"medium"|"low", "reason" }] }`;
}

async function classifyFilesWithLlm(fileEntries) {
  const client = getClient();
  if (!client) return null;

  const payload = fileEntries.map((f) => ({
    filename: f.filename,
    initialCategoryKey: f.categoryKey,
    folderHint: f.folderHint || null,
    ocrExcerpt: (f.ocrText || '').slice(0, 3000),
  }));

  const response = await client.chat.completions.create({
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    max_tokens: Number(process.env.OPENAI_MAX_TOKENS || 2000),
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: buildClassifierSystemPrompt() },
      { role: 'user', content: JSON.stringify({ files: payload }) },
    ],
  });

  const raw = response.choices[0]?.message?.content || '{}';
  const parsed = JSON.parse(raw);
  const list = parsed.classifications || parsed.files || [];
  return Array.isArray(list) ? list : [];
}

/**
 * @param {Array<{ filename: string, categoryKey?: string, folderHint?: string, ocrText?: string }>} fileEntries
 */
export async function classifyFilesForEmployee({ fileEntries = [], skipLlm = false }) {
  const warnings = [];
  const heuristics = fileEntries.map((f) => ({
    filename: f.filename,
    ...classifyFileCategoryHeuristic({
      filename: f.filename,
      ocrText: f.ocrText,
      initialCategoryKey: f.categoryKey,
    }),
  }));

  if (skipLlm || !isLlmEnabled()) {
    if (!skipLlm) {
      warnings.push('LLM désactivé — classification par heuristique OCR uniquement');
    }
    return {
      classifications: heuristics.map((h, i) => ({
        filename: h.filename,
        categoryKey: h.categoryKey,
        confidence: h.confidence,
        reason: h.reason,
        initialCategoryKey: fileEntries[i]?.categoryKey,
      })),
      warnings,
    };
  }

  try {
    const llmResults = await classifyFilesWithLlm(fileEntries);
    const byName = Object.fromEntries(
      llmResults.map((r) => [r.filename, r]),
    );

    const classifications = fileEntries.map((f, i) => {
      const llm = byName[f.filename];
      if (llm && VALID_KEYS.has(llm.categoryKey)) {
        return {
          filename: f.filename,
          categoryKey: llm.categoryKey,
          confidence: llm.confidence || 'medium',
          reason: llm.reason || 'Classification ChatGPT',
          initialCategoryKey: f.categoryKey,
        };
      }
      const h = heuristics[i];
      warnings.push(`ChatGPT n'a pas classé ${f.filename} — repli heuristique`);
      return {
        filename: f.filename,
        categoryKey: h.categoryKey,
        confidence: h.confidence,
        reason: h.reason,
        initialCategoryKey: f.categoryKey,
      };
    });

    return { classifications, warnings };
  } catch (err) {
    warnings.push(`Erreur classification ChatGPT: ${err.message}`);
    return {
      classifications: heuristics.map((h, i) => ({
        filename: h.filename,
        categoryKey: h.categoryKey,
        confidence: h.confidence,
        reason: h.reason,
        initialCategoryKey: fileEntries[i]?.categoryKey,
      })),
      warnings,
    };
  }
}
