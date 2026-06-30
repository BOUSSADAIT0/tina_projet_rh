import { DOSSIER_CATEGORIES } from './dossierCategories.js';
import { DOCUMENT_TYPES } from './documents.js';
import { ETAPE_KEYS } from './etapes.js';

const CATEGORY_RULES = {
  AUTORISATION_TRAVAIL: {
    fields: ['prenom', 'nom', 'nationalite', 'dateDelivrance', 'dateExpiration', 'docNumero'],
    keywords: ['titre de sejour', 'autorisation', 'prefecture', 'valable jusqu'],
    hint: 'Document titre de séjour ou autorisation de travail — extraire identité et dates de validité.',
  },
  CNI: {
    fields: ['prenom', 'nom', 'nationalite', 'dateDelivrance', 'dateExpiration', 'docNumero'],
    keywords: ['carte nationale', 'republique francaise', 'n°', 'valable jusqu'],
    hint: "Carte nationale d'identité — extraire identité et dates de validité.",
  },
  PASSEPORT: {
    fields: ['prenom', 'nom', 'nationalite', 'dateDelivrance', 'dateExpiration', 'docNumero'],
    keywords: ['passeport', 'passport', 'republique', 'valable jusqu'],
    hint: 'Passeport — extraire identité et dates de validité.',
  },
  CONTRAT: {
    fields: ['poste', 'typeContrat', 'hireDate', 'dateEmbauche'],
    keywords: ['contrat', 'embauche', 'cdi', 'cdd', 'poste', 'salaire'],
    hint: 'Contrat de travail — poste, type de contrat et date d\'embauche.',
  },
  CV: {
    fields: ['poste', 'nationalite', 'prenom', 'nom'],
    keywords: ['experience', 'formation', 'competences', 'curriculum'],
    hint: 'CV — poste visé et nationalité si mentionnée.',
  },
  CARTE_BTP: {
    fields: ['dateDelivrance', 'dateExpiration'],
    keywords: ['carte btp', 'pro btp', 'valable'],
    hint: 'Carte BTP — dates de validité.',
  },
  CPAM: {
    fields: ['dateDelivrance', 'dateExpiration'],
    keywords: ['cpam', 'assurance maladie', 'vitale', 'affiliation'],
    hint: 'Document CPAM / carte vitale.',
  },
  PRO_BTP_CIBTP: {
    fields: ['dateDelivrance', 'dateExpiration'],
    keywords: ['cibtp', 'pro btp', 'assurance'],
    hint: 'Attestation Pro BTP / CIBTP.',
  },
  VISITE_MEDICALE: {
    fields: ['dateDelivrance', 'dateExpiration'],
    keywords: ['visite medicale', 'aptitude', 'medecine du travail'],
    hint: 'Visite médicale — date et validité.',
  },
  CORRESPONDANCES: {
    fields: ['workflowHint'],
    keywords: ['france travail', 'prefecture', 'relance', 'visa', 'ministere', 'dreets'],
    hint: 'Correspondance administrative — indiquer l\'étape workflow probable (FT, préfecture, relance, visa, titre).',
  },
  BULLETINS: {
    fields: ['hireDate'],
    keywords: ['bulletin', 'salaire', 'net a payer', 'net à payer', 'paie'],
    hint: 'Bulletin de salaire — date d\'embauche approximative si première paie.',
  },
  RIB: {
    fields: ['prenom', 'nom'],
    keywords: ['rib', 'iban', 'bic', 'releve identite bancaire', 'relevé identité bancaire', 'coordonnees bancaires'],
    hint: 'Relevé d\'identité bancaire (RIB) — titulaire du compte si lisible.',
  },
  HABILITATION: {
    fields: ['dateDelivrance', 'dateExpiration'],
    keywords: ['habilitation', 'electrique', 'caces', 'autorisation de conduite'],
    hint: 'Habilitation / autorisation de conduite — dates de validité.',
  },
  FORMATIONS: {
    fields: ['dateDelivrance', 'dateExpiration'],
    keywords: ['formation', 'attestation de formation', 'certificat', 'stage'],
    hint: 'Attestation ou certificat de formation.',
  },
  SANCTIONS: {
    fields: ['dateDelivrance'],
    keywords: ['sanction', 'avertissement', 'blame', 'mise a pied'],
    hint: 'Document disciplinaire ou sanction.',
  },
  MALADIE_AT: {
    fields: ['dateDelivrance', 'dateExpiration'],
    keywords: ['arret de travail', 'arrêt de travail', 'accident du travail', 'at ', 'maladie professionnelle'],
    hint: 'Arrêt maladie ou accident du travail.',
  },
  ATTESTATION: {
    fields: ['dateDelivrance', 'dateExpiration'],
    keywords: ['attestation', 'certificat', 'justificatif'],
    hint: 'Attestation diverse (hors catégories plus spécifiques).',
  },
  DOCUMENTS_ADMINISTRATIFS: {
    fields: ['dateDelivrance', 'dateExpiration'],
    keywords: [],
    hint: 'Document administratif non classé — à reclasser si possible.',
  },
};

const DOC_KEY_RULES = Object.fromEntries(
  DOCUMENT_TYPES.map((d) => [d.key, {
    fields: ['dateDelivrance', 'dateExpiration'],
    hint: `Document conformité ${d.label} — dates si présentes.`,
  }]),
);

export function getRuleForCategory(categoryKey) {
  const base = CATEGORY_RULES[categoryKey] || {
    fields: ['dateDelivrance', 'dateExpiration'],
    keywords: [],
    hint: `Catégorie ${categoryKey} — extraire dates et informations identifiables.`,
  };
  const cat = DOSSIER_CATEGORIES.find((c) => c.key === categoryKey);
  return { ...base, mapsToDocKey: cat?.mapsToDocKey || null };
}

export function getRuleForDocKey(docKey) {
  return DOC_KEY_RULES[docKey] || { fields: ['dateDelivrance', 'dateExpiration'], hint: `Document ${docKey}` };
}

export function buildLlmContextHints(fileEntries) {
  const hints = [];
  const seen = new Set();
  for (const f of fileEntries) {
    if (!f.categoryKey || seen.has(f.categoryKey)) continue;
    seen.add(f.categoryKey);
    const rule = getRuleForCategory(f.categoryKey);
    hints.push({ categoryKey: f.categoryKey, mapsToDocKey: rule.mapsToDocKey, hint: rule.hint, fields: rule.fields });
  }
  return hints;
}

export const WORKFLOW_STEP_KEYS = ETAPE_KEYS;

export { CATEGORY_RULES, DOC_KEY_RULES };
