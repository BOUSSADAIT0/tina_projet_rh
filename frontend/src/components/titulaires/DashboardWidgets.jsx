import KpiCard from '../ui/KpiCard';

const WIDGETS = [
  { key: 'titre_expire', label: 'Pièces expirées', statKey: 'titresExpires', accent: 'red' },
  { key: 'titre_bientot', label: 'Pièces bientôt expirées', statKey: 'titresBientot', accent: 'amber' },
  { key: 'docs_manquants', label: 'Documents manquants', statKey: 'documentsManquants', accent: 'stone' },
  { key: 'docs_expires', label: 'Documents expirés', statKey: 'documentsExpires', accent: 'red' },
  { key: 'assurance_btp_manquante', label: 'Assurance BTP manquante', statKey: 'assuranceBtpManquante', accent: 'amber' },
  { key: 'carte_vitale_manquante', label: 'Carte Vitale manquante', statKey: 'carteVitaleManquante', accent: 'stone' },
];

export default function DashboardWidgets({ stats, activeFiltre, onFiltreChange }) {
  if (!stats) return null;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2">
      {WIDGETS.map((w) => (
        <KpiCard
          key={w.key}
          label={w.label}
          value={stats[w.statKey] ?? 0}
          accent={w.accent}
          onClick={() => onFiltreChange(activeFiltre === w.key ? '' : w.key)}
          active={activeFiltre === w.key}
        />
      ))}
    </div>
  );
}
