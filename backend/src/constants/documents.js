export const ALERT_DAYS = 40;

export const DOCUMENT_TYPES = [
  { key: 'TITRE_SEJOUR', label: 'Titre de séjour', icon: 'IdCard' },
  { key: 'PASSEPORT', label: 'Passeport', icon: 'BookOpen' },
  { key: 'CARTE_VITALE', label: 'Carte Vitale', icon: 'Heart' },
  { key: 'ATTESTATION_DROITS', label: 'Attestation de droits', icon: 'FileCheck' },
  { key: 'ASSURANCE_BTP', label: 'Assurance BTP', icon: 'Shield' },
  { key: 'CARTE_BTP', label: 'Carte BTP', icon: 'HardHat' },
  { key: 'PERMIS_CONDUIRE', label: 'Permis de conduire', icon: 'Car' },
  { key: 'JUSTIFICATIF_DOMICILE', label: 'Justificatif de domicile', icon: 'Home' },
  { key: 'PHOTO_IDENTITE', label: "Photo d'identité", icon: 'Camera' },
];

export const DOCUMENT_KEYS = DOCUMENT_TYPES.map((d) => d.key);

export const STATUS = {
  MANQUANT: 'MANQUANT',
  EXPIRE: 'EXPIRE',
  A_RENOUVELER: 'A_RENOUVELER',
  VALIDE: 'VALIDE',
};

export function labelDocument(key, customLabel) {
  if (customLabel) return customLabel;
  const found = DOCUMENT_TYPES.find((d) => d.key === key);
  return found?.label || key;
}

export function createDefaultDocuments() {
  return DOCUMENT_TYPES.map(({ key }) => ({
    key,
    dateDelivrance: null,
    dateExpiration: null,
    fichier: null,
  }));
}

export function daysUntilExpiration(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return Math.ceil((d - today) / (1000 * 60 * 60 * 24));
}

export function computeDocumentStatus(doc, { permisRequis = false } = {}) {
  if (doc.key === 'PERMIS_CONDUIRE' && !permisRequis) {
    return { status: STATUS.VALIDE, daysRemaining: null, ignored: true };
  }

  if (!doc.fichier) {
    return { status: STATUS.MANQUANT, daysRemaining: null, ignored: false };
  }

  if (!doc.dateExpiration) {
    return { status: STATUS.VALIDE, daysRemaining: null, ignored: false };
  }

  const days = daysUntilExpiration(doc.dateExpiration);
  if (days === null) {
    return { status: STATUS.VALIDE, daysRemaining: null, ignored: false };
  }
  if (days < 0) {
    return { status: STATUS.EXPIRE, daysRemaining: days, ignored: false };
  }
  if (days <= ALERT_DAYS) {
    return { status: STATUS.A_RENOUVELER, daysRemaining: days, ignored: false };
  }
  return { status: STATUS.VALIDE, daysRemaining: days, ignored: false };
}

export function computeTitreSejourStatus(titreSejour) {
  if (!titreSejour?.dateExpiration) {
    return { status: STATUS.MANQUANT, daysRemaining: null };
  }
  const days = daysUntilExpiration(titreSejour.dateExpiration);
  if (days === null) {
    return { status: STATUS.MANQUANT, daysRemaining: null };
  }
  if (days < 0) {
    return { status: STATUS.EXPIRE, daysRemaining: days };
  }
  if (days <= ALERT_DAYS) {
    return { status: STATUS.A_RENOUVELER, daysRemaining: days };
  }
  return { status: STATUS.VALIDE, daysRemaining: days };
}
