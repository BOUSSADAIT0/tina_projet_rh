import clsx from 'clsx';

const WIDGETS = [
  { key: 'titre_expire', label: 'Titres expirés', statKey: 'titresExpires', color: 'border-red-300 bg-red-50' },
  { key: 'titre_bientot', label: 'Titres bientôt expirés', statKey: 'titresBientot', color: 'border-orange-300 bg-orange-50' },
  { key: 'docs_manquants', label: 'Documents manquants', statKey: 'documentsManquants', color: 'border-slate-300 bg-slate-50' },
  { key: 'docs_expires', label: 'Documents expirés', statKey: 'documentsExpires', color: 'border-red-200 bg-red-50/70' },
  { key: 'assurance_btp_manquante', label: 'Assurance BTP manquante', statKey: 'assuranceBtpManquante', color: 'border-amber-300 bg-amber-50' },
  { key: 'carte_vitale_manquante', label: 'Carte Vitale manquante', statKey: 'carteVitaleManquante', color: 'border-blue-300 bg-blue-50' },
];

export default function DashboardWidgets({ stats, activeFiltre, onFiltreChange }) {
  if (!stats) return null;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2">
      {WIDGETS.map((w) => (
        <button
          key={w.key}
          type="button"
          onClick={() => onFiltreChange(activeFiltre === w.key ? '' : w.key)}
          className={clsx(
            'rounded-xl border-2 p-3 text-left transition hover:shadow-sm',
            w.color,
            activeFiltre === w.key && 'ring-2 ring-blue-500 ring-offset-1',
          )}
        >
          <p className="text-2xl font-black text-slate-900">{stats[w.statKey] ?? 0}</p>
          <p className="text-xs font-bold text-slate-600 mt-1 leading-tight">{w.label}</p>
        </button>
      ))}
    </div>
  );
}
