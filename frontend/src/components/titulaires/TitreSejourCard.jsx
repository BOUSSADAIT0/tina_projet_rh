import clsx from 'clsx';
import StatusBadge from './StatusBadge';

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR');
}

const BG = {
  EXPIRE: 'border-red-300 bg-red-50',
  A_RENOUVELER: 'border-orange-300 bg-orange-50',
  MANQUANT: 'border-slate-300 bg-slate-50',
  VALIDE: 'border-green-300 bg-green-50',
};

export default function TitreSejourCard({ titreSejour, titreStatus }) {
  if (!titreSejour) return null;

  const status = titreStatus?.status || 'MANQUANT';
  const days = titreStatus?.daysRemaining;

  return (
    <div className={clsx('rounded-2xl border-2 p-4', BG[status] || BG.MANQUANT)}>
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <h3 className="font-black text-slate-900">Titre de séjour</h3>
        <StatusBadge status={status} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
        <div>
          <p className="text-xs font-bold text-slate-500">Numéro</p>
          <p className="font-bold text-slate-800">{titreSejour.numero || '—'}</p>
        </div>
        <div>
          <p className="text-xs font-bold text-slate-500">Type</p>
          <p className="font-bold text-slate-800">{titreSejour.type || '—'}</p>
        </div>
        <div>
          <p className="text-xs font-bold text-slate-500">Date de délivrance</p>
          <p className="font-bold text-slate-800">{formatDate(titreSejour.dateDelivrance)}</p>
        </div>
        <div>
          <p className="text-xs font-bold text-slate-500">Date d'expiration</p>
          <p className="font-bold text-slate-800">{formatDate(titreSejour.dateExpiration)}</p>
        </div>
      </div>
      {days !== null && days !== undefined && (
        <p className={clsx(
          'mt-3 text-sm font-black',
          days < 0 ? 'text-red-700' : days <= 40 ? 'text-orange-700' : 'text-green-700',
        )}>
          {days < 0
            ? `Expiré depuis ${Math.abs(days)} jour(s)`
            : `${days} jour(s) restant(s) avant expiration`}
        </p>
      )}
    </div>
  );
}
