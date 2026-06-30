/** Correspondance noms de sous-dossiers UNC → category_key OLTP */

const FOLDER_TO_CATEGORY = {
  'VISITE MEDICALE': 'VISITE_MEDICALE',
  VISITE_MEDICALE: 'VISITE_MEDICALE',
  HABILITATION: 'HABILITATION',
  'MALADIE AT': 'MALADIE_AT',
  MALADIE_AT: 'MALADIE_AT',
  CONTRAT: 'CONTRAT',
  CONTRATS: 'CONTRAT',
  CV: 'CV',
  RIB: 'RIB',
  'PRO BTP': 'PRO_BTP_CIBTP',
  PRO_BTP: 'PRO_BTP_CIBTP',
  CIBTP: 'PRO_BTP_CIBTP',
  ATTESTATION: 'ATTESTATION',
  ATTESTATIONS: 'ATTESTATION',
  CORRESPONDANCES: 'CORRESPONDANCES',
  FORMATIONS: 'FORMATIONS',
  SANCTIONS: 'SANCTIONS',
  BULLETINS: 'BULLETINS',
  'BULLETINS DE SALAIRE': 'BULLETINS',
  'CARTE BTP': 'CARTE_BTP',
  CARTE_BTP: 'CARTE_BTP',
  CPAM: 'CPAM',
  'AUTORISATION DE TRAVAIL': 'AUTORISATION_TRAVAIL',
  AUTORISATION_TRAVAIL: 'AUTORISATION_TRAVAIL',
  CNI: 'CNI',
  'CARTE IDENTITE': 'CNI',
  'CARTE NATIONALE D IDENTITE': 'CNI',
  'CARTE NATIONALE IDENTITE': 'CNI',
  PASSEPORT: 'PASSEPORT',
  PASSPORT: 'PASSEPORT',
  'DOCUMENTS ADMINISTRATIFS': 'DOCUMENTS_ADMINISTRATIFS',
  DOCUMENTS_ADMINISTRATIFS: 'DOCUMENTS_ADMINISTRATIFS',
  TITRE_SEJOUR: 'AUTORISATION_TRAVAIL',
  TITULAIRE: null,
};

export function normalizeFolderName(name) {
  return String(name).trim().toUpperCase().replace(/\s+/g, ' ');
}

export function mapFolderToCategory(folderName) {
  const key = normalizeFolderName(folderName);
  if (FOLDER_TO_CATEGORY[key] !== undefined) return FOLDER_TO_CATEGORY[key];
  const slug = key.replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  return FOLDER_TO_CATEGORY[slug] ?? slug;
}

export function parseEmployeeFolderName(folderName) {
  const m = folderName.match(/^DOSSIER_(\d+)_(.+)$/i);
  if (m) {
    const parts = m[2].split('_').filter(Boolean);
    const prenom = parts[0] || 'INCONNU';
    const nom = parts.slice(1).join('_') || 'INCONNU';
    return { id: Number(m[1]), prenom, nom };
  }
  const parts = folderName.replace(/_/g, ' ').split(' ').filter(Boolean);
  if (parts.length >= 2) {
    return { id: null, prenom: parts[0], nom: parts.slice(1).join(' ') };
  }
  return { id: null, prenom: 'INCONNU', nom: folderName };
}
