export const ETAPES = [
  { key: 'DOSSIER_OUVERT', label: 'Dossier ouvert' },
  { key: 'ANNONCE_FT', label: 'Annonce FT publiée' },
  { key: 'ATF', label: 'Attestation FT' },
  { key: 'DOSSIER_MINISTERE_AT', label: 'Dossier ministère AT' },
  { key: 'AT_DEPOSEE', label: 'AT déposée' },
  { key: 'RELANCE_1', label: 'Relance 1' },
  { key: 'RELANCE_2', label: 'Relance 2' },
  { key: 'AT_VALIDEE', label: 'AT validée' },
  { key: 'VALIDATION_VISA', label: 'Validation visa' },
  { key: 'VISA_ACCORDE', label: 'Visa accordé' },
  { key: 'TITRE_SEJOUR', label: 'Titre de séjour' },
];

export const ETAPE_KEYS = ETAPES.map((e) => e.key);

export const ETAPE_URLS = {
  ANNONCE_FT: 'https://pro.francetravail.fr/accueil/description/publier-offre',
  AT_DEPOSEE: 'https://administration-etrangers-en-france.interieur.gouv.fr/',
};

export const NATIONALITES = [
  'Algérienne', 'Marocaine', 'Tunisienne',
  'Française', 'Espagnole', 'Portugaise', 'Italienne',
  'Sénégalaise', 'Malienne', 'Ivoirienne', 'Camerounaise',
  'Chinoise', 'Indienne', 'Britannique', 'Américaine', 'Canadienne',
];

export function labelEtape(key) {
  const found = ETAPES.find((e) => e.key === key);
  return found ? found.label : key || '-';
}

export function indexEtape(key) {
  return ETAPE_KEYS.indexOf(key);
}

export function createEmptyEtapes() {
  const etapes = {};
  for (const k of ETAPE_KEYS) {
    etapes[k] = { done: false, doneAt: null, commentaire: '', lien: '' };
  }
  return etapes;
}

export function isEtapeLocked(etapes, index) {
  if (index <= 0) return false;
  const prevKey = ETAPE_KEYS[index - 1];
  return !etapes[prevKey]?.done;
}

export function lastDoneOrOpen(etapes) {
  let lastDoneIndex = -1;
  for (let i = 0; i < ETAPE_KEYS.length; i++) {
    if (etapes[ETAPE_KEYS[i]]?.done) lastDoneIndex = i;
  }
  if (lastDoneIndex < 0) return 'DOSSIER_OUVERT';
  return ETAPE_KEYS[lastDoneIndex];
}
