/** Référentiel catégories dossier RH A3S — source de vérité applicative */

import { isFrenchNationality } from '../utils/nationality.js';

export const DOSSIER_CATEGORY_GROUPS = {
  admin: 'Administratif',
  sante: 'Santé',
  contrat: 'Contrat',
  formation: 'Formation',
  correspondance: 'Correspondance',
  conformite: 'Conformité',
};

export const DOSSIER_CATEGORIES = [
  { key: 'VISITE_MEDICALE', label: 'Visite médicale', group: 'sante', hasExpiryAlert: true, icon: 'Heart' },
  { key: 'HABILITATION', label: 'Habilitation', group: 'formation', hasExpiryAlert: true, icon: 'Shield' },
  { key: 'MALADIE_AT', label: 'Maladie / AT', group: 'sante', hasExpiryAlert: false, icon: 'FileCheck' },
  { key: 'CONTRAT', label: 'Contrat', group: 'contrat', hasExpiryAlert: true, icon: 'FileText' },
  { key: 'CV', label: 'CV', group: 'admin', hasExpiryAlert: false, icon: 'BookOpen' },
  { key: 'RIB', label: 'RIB', group: 'admin', hasExpiryAlert: false, icon: 'CreditCard' },
  {
    key: 'AUTORISATION_TRAVAIL',
    label: 'Titre de séjour',
    group: 'admin',
    hasExpiryAlert: true,
    icon: 'IdCard',
    mapsToDocKey: 'TITRE_SEJOUR',
    requiresNonFrench: true,
  },
  {
    key: 'PASSEPORT',
    label: 'Passeport',
    group: 'admin',
    hasExpiryAlert: true,
    icon: 'BookOpen',
    mapsToDocKey: 'PASSEPORT',
  },
  { key: 'PRO_BTP_CIBTP', label: 'Pro BTP / CIBTP', group: 'conformite', hasExpiryAlert: true, icon: 'Shield', mapsToDocKey: 'ASSURANCE_BTP' },
  { key: 'ATTESTATION', label: 'Attestations', group: 'admin', hasExpiryAlert: false, icon: 'FileCheck' },
  { key: 'CORRESPONDANCES', label: 'Correspondances', group: 'correspondance', hasExpiryAlert: false, icon: 'Mail' },
  { key: 'FORMATIONS', label: 'Formations', group: 'formation', hasExpiryAlert: true, icon: 'GraduationCap' },
  { key: 'SANCTIONS', label: 'Sanctions', group: 'admin', hasExpiryAlert: false, icon: 'AlertTriangle' },
  { key: 'BULLETINS', label: 'Bulletins de salaire', group: 'admin', hasExpiryAlert: false, icon: 'Banknote' },
  { key: 'CARTE_BTP', label: 'Carte BTP', group: 'conformite', hasExpiryAlert: true, icon: 'HardHat', mapsToDocKey: 'CARTE_BTP' },
  { key: 'CPAM', label: 'CPAM', group: 'conformite', hasExpiryAlert: false, icon: 'Heart', mapsToDocKey: 'CARTE_VITALE' },
  {
    key: 'CNI',
    label: "Carte nationale d'identité",
    group: 'conformite',
    hasExpiryAlert: true,
    icon: 'IdCard',
    mapsToDocKey: 'CNI',
    requiresFrench: true,
  },
  { key: 'DOCUMENTS_ADMINISTRATIFS', label: 'Documents administratifs', group: 'admin', hasExpiryAlert: false, icon: 'FolderOpen' },
];

export const DOSSIER_CATEGORY_KEYS = DOSSIER_CATEGORIES.map((c) => c.key);

export const DOSSIER_STATUS = {
  EN_COURS: 'EN_COURS',
  COMPLET: 'COMPLET',
  SORTI: 'SORTI',
};

export const DOSSIER_STATUS_LABELS = {
  EN_COURS: 'En cours',
  COMPLET: 'Complet',
  SORTI: 'Sorti',
};

export const ALLOWED_UPLOAD_EXTENSIONS = [
  '.pdf', '.jpg', '.jpeg', '.png', '.webp', '.gif', '.docx', '.doc', '.xls', '.xlsx',
];

export function getCategoryByKey(key) {
  return DOSSIER_CATEGORIES.find((c) => c.key === key);
}

export function isDossierCategoryVisible(cat, nationalite) {
  if (cat.requiresNonFrench && isFrenchNationality(nationalite)) return false;
  if (cat.requiresFrench && !isFrenchNationality(nationalite)) return false;
  return true;
}

export function getDossierCategoriesForEmployee(nationalite) {
  return DOSSIER_CATEGORIES.filter((cat) => isDossierCategoryVisible(cat, nationalite));
}

export function isAllowedExtension(filename) {
  const ext = String(filename).toLowerCase().match(/\.[^.]+$/)?.[0] || '';
  return ALLOWED_UPLOAD_EXTENSIONS.includes(ext);
}
