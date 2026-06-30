import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users, FileText, ShieldCheck, AlertTriangle, ArrowRight,
  TrendingUp, Banknote, FolderOpen, Heart,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import KpiCard from '../components/ui/KpiCard';
import Card, { CardHeader } from '../components/ui/Card';
import { fetchAnalyticsOverview } from '../api';

const ALERT_WIDGETS = [
  { key: 'titre_expire', label: 'Titres expirés', statKey: 'titresExpires', accent: 'red' },
  { key: 'titre_bientot', label: 'Expire bientôt', statKey: 'titresBientot', accent: 'amber' },
  { key: 'docs_manquants', label: 'Docs manquants', statKey: 'documentsManquants', accent: 'stone' },
  { key: 'docs_expires', label: 'Docs expirés', statKey: 'documentsExpires', accent: 'red' },
];

const QUICK_LINKS = [
  {
    to: '/demarches',
    title: 'Démarches titre de séjour',
    description: 'Suivi des salariés en cours de régularisation.',
    icon: FileText,
    accent: 'border-brand-200 bg-gradient-to-br from-brand-50 to-white',
  },
  {
    to: '/titulaires',
    title: 'Suivi titulaires',
    description: 'Documents, renouvellements et alertes.',
    icon: ShieldCheck,
    accent: 'border-emerald-200 bg-gradient-to-br from-emerald-50 to-white',
  },
];

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAnalyticsOverview()
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-8 text-center text-sm font-semibold text-earth-600">Chargement…</div>;
  }

  const headcount = data?.headcount || {};
  const titulaires = data?.titulaires || {};
  const dossierRh = data?.dossierRh || {};
  const dwh = data?.dwh || { available: false };

  return (
    <div className="h-full overflow-y-auto p-4 md:p-6">
      <PageHeader
        title="Tableau de bord"
        subtitle="Vue d'ensemble RH — Entreprise A3S"
      />

      {error && (
        <div className="mb-4 rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-2 text-sm">
          {error}
          <span className="block text-xs mt-1 text-red-600">
            Vérifiez que PostgreSQL et le backend tournent (port 3002).
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <KpiCard label="Effectif total" value={headcount.total} icon={Users} accent="stone" />
        <KpiCard label="En démarches" value={headcount.demarches} icon={FileText} accent="orange" />
        <KpiCard label="Titulaires actifs" value={headcount.titulaires} icon={ShieldCheck} accent="emerald" />
        <KpiCard
          label="Alertes critiques"
          value={data?.alertesCritiques ?? 0}
          icon={AlertTriangle}
          accent="red"
        />
      </div>

      <Card className="mb-6" padding>
        <CardHeader title="Alertes titulaires" subtitle="Cliquez pour filtrer la liste des titulaires" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {ALERT_WIDGETS.map((w) => (
            <Link
              key={w.key}
              to={w.key ? `/titulaires?filtre=${w.key}` : '/titulaires'}
              className="block"
            >
              <KpiCard
                label={w.label}
                value={titulaires[w.statKey] ?? 0}
                accent={w.accent}
                className="w-full"
              />
            </Link>
          ))}
        </div>
      </Card>

      <Card className="mb-6" padding>
        <CardHeader title="Dossier RH A3S" subtitle="Complétude et alertes administratives" />
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
          <KpiCard label="Dossiers en cours" value={dossierRh.dossiersEnCours ?? 0} icon={FolderOpen} accent="stone" />
          <KpiCard label="VM expirées" value={dossierRh.visitesMedicalesExpirees ?? 0} icon={Heart} accent="red" />
          <KpiCard label="Habilitations manquantes" value={dossierRh.habilitationsManquantes ?? 0} icon={ShieldCheck} accent="amber" />
          <KpiCard label="Contrats manquants" value={dossierRh.contratsManquants ?? 0} icon={FileText} accent="orange" />
          <KpiCard
            label="Complétude moyenne"
            value={dossierRh.tauxCompletudeMoyen != null ? `${dossierRh.tauxCompletudeMoyen}%` : '—'}
            icon={TrendingUp}
            accent="emerald"
          />
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        {QUICK_LINKS.map((link) => {
          const Icon = link.icon;
          return (
            <Link
              key={link.to}
              to={link.to}
              className={`rounded-2xl border p-5 shadow-card transition hover:shadow-card-hover focus-ring ${link.accent}`}
            >
              <div className="flex items-start gap-4">
                <div className="rounded-xl bg-white border border-warm-200 p-3 shrink-0">
                  <Icon className="w-7 h-7 text-earth-700" />
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="text-base font-bold text-earth-800">{link.title}</h2>
                  <p className="mt-1 text-sm text-earth-600">{link.description}</p>
                  <span className="inline-flex items-center gap-1 mt-3 text-sm font-semibold text-brand-600">
                    Accéder <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      <Card padding>
        <CardHeader
          title="Indicateurs avancés (DWH)"
          subtitle={
            dwh.available
              ? (dwh.demoOnly
                ? 'Marts OLTP réels — paie/turnover masqués (seeds démo non activés)'
                : 'Données entrepôt à jour')
              : 'Entrepôt de données non configuré'
          }
        />
        {dwh.available ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-warm-200 bg-warm-50 p-3">
              <div className="flex items-center gap-2 text-earth-600 mb-1">
                <TrendingUp className="w-4 h-4" />
                <span className="text-xs font-semibold">Effectif DWH</span>
              </div>
              <p className="text-xl font-bold text-earth-800">
                {dwh.headcount?.headcount ?? '—'}
              </p>
            </div>
            {!dwh.demoOnly && (
              <>
                <div className="rounded-xl border border-warm-200 bg-warm-50 p-3">
                  <div className="flex items-center gap-2 text-earth-600 mb-1">
                    <Banknote className="w-4 h-4" />
                    <span className="text-xs font-semibold">Masse salariale</span>
                  </div>
                  <p className="text-xl font-bold text-earth-800">
                    {dwh.payroll?.total_payroll_cost != null
                      ? `${Number(dwh.payroll.total_payroll_cost).toLocaleString('fr-FR')} €`
                      : '—'}
                  </p>
                </div>
                <div className="rounded-xl border border-warm-200 bg-warm-50 p-3">
                  <div className="flex items-center gap-2 text-earth-600 mb-1">
                    <TrendingUp className="w-4 h-4" />
                    <span className="text-xs font-semibold">Turnover</span>
                  </div>
                  <p className="text-xl font-bold text-earth-800">
                    {dwh.turnover?.turnover_rate_pct != null
                      ? `${Number(dwh.turnover.turnover_rate_pct).toFixed(1)} %`
                      : '—'}
                  </p>
                </div>
              </>
            )}
            <div className="rounded-xl border border-warm-200 bg-warm-50 p-3">
              <div className="flex items-center gap-2 text-earth-600 mb-1">
                <FolderOpen className="w-4 h-4" />
                <span className="text-xs font-semibold">Complétude dossier (DWH)</span>
              </div>
              <p className="text-xl font-bold text-earth-800">
                {dwh.dossierCompleteness?.avg_completeness_pct != null
                  ? `${Number(dwh.dossierCompleteness.avg_completeness_pct).toFixed(1)} %`
                  : '—'}
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-warm-200 bg-warm-50/50 p-6 text-center">
            <p className="text-sm text-earth-600">
              Configurez <code className="text-xs bg-white px-1 py-0.5 rounded">DWH_DATABASE_URL</code> pour afficher masse salariale et turnover.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}
