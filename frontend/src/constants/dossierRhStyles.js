/** Palette visuelle Dossier RH A3S — classes Tailwind statiques pour le build Vite */

export const DOSSIER_GROUP_ORDER = [
  'sante',
  'contrat',
  'formation',
  'conformite',
  'admin',
  'correspondance',
];

export const GROUP_STYLES = {
  admin: {
    container: 'border-slate-200',
    header: 'bg-slate-50 text-slate-900 hover:bg-slate-100',
    body: 'bg-slate-50/40',
    dot: 'bg-slate-400',
    categoryFallback: 'bg-slate-50/80 border-l-4 border-slate-300',
  },
  sante: {
    container: 'border-emerald-200',
    header: 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100',
    body: 'bg-emerald-50/30',
    dot: 'bg-emerald-400',
    categoryFallback: 'bg-emerald-50/80 border-l-4 border-emerald-300',
  },
  contrat: {
    container: 'border-amber-200',
    header: 'bg-amber-50 text-amber-900 hover:bg-amber-100',
    body: 'bg-amber-50/30',
    dot: 'bg-amber-400',
    categoryFallback: 'bg-amber-50/80 border-l-4 border-amber-300',
  },
  formation: {
    container: 'border-violet-200',
    header: 'bg-violet-50 text-violet-900 hover:bg-violet-100',
    body: 'bg-violet-50/30',
    dot: 'bg-violet-400',
    categoryFallback: 'bg-violet-50/80 border-l-4 border-violet-300',
  },
  correspondance: {
    container: 'border-sky-200',
    header: 'bg-sky-50 text-sky-900 hover:bg-sky-100',
    body: 'bg-sky-50/30',
    dot: 'bg-sky-400',
    categoryFallback: 'bg-sky-50/80 border-l-4 border-sky-300',
  },
  conformite: {
    container: 'border-orange-200',
    header: 'bg-orange-50 text-orange-900 hover:bg-orange-100',
    body: 'bg-orange-50/30',
    dot: 'bg-orange-400',
    categoryFallback: 'bg-orange-50/80 border-l-4 border-orange-300',
  },
};

export const CATEGORY_STYLES = {
  VISITE_MEDICALE: 'bg-emerald-50 border-l-4 border-emerald-400',
  MALADIE_AT: 'bg-teal-50 border-l-4 border-teal-400',
  CONTRAT: 'bg-amber-50/80 border-l-4 border-amber-400',
  HABILITATION: 'bg-violet-50/80 border-l-4 border-violet-400',
  FORMATIONS: 'bg-indigo-50 border-l-4 border-indigo-300',
  CV: 'bg-slate-50 border-l-4 border-slate-400',
  RIB: 'bg-zinc-50 border-l-4 border-zinc-400',
  AUTORISATION_TRAVAIL: 'bg-blue-50 border-l-4 border-blue-400',
  PASSEPORT: 'bg-cyan-50 border-l-4 border-cyan-400',
  ATTESTATION: 'bg-stone-50 border-l-4 border-stone-400',
  SANCTIONS: 'bg-rose-50 border-l-4 border-rose-300',
  BULLETINS: 'bg-yellow-50 border-l-4 border-yellow-400',
  DOCUMENTS_ADMINISTRATIFS: 'bg-neutral-50 border-l-4 border-neutral-400',
  CORRESPONDANCES: 'bg-sky-50 border-l-4 border-sky-400',
  PRO_BTP_CIBTP: 'bg-orange-50 border-l-4 border-orange-400',
  CARTE_BTP: 'bg-amber-50 border-l-4 border-amber-500',
  CPAM: 'bg-pink-50 border-l-4 border-pink-300',
  CNI: 'bg-lime-50 border-l-4 border-lime-400',
};

export function getGroupStyles(groupKey) {
  return GROUP_STYLES[groupKey] || GROUP_STYLES.admin;
}

export function getCategoryStyles(categoryKey, groupKey) {
  return CATEGORY_STYLES[categoryKey] || getGroupStyles(groupKey).categoryFallback;
}
