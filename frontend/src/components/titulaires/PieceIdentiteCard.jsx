import clsx from 'clsx';
import StatusBadge from './StatusBadge';
import Card from '../ui/Card';
import { IDENTITY_DOC_LABELS } from '../../constants/documents';

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR');
}

const BG = {
  EXPIRE: 'border-red-200 bg-red-50',
  A_RENOUVELER: 'border-amber-200 bg-amber-50',
  MANQUANT: 'border-warm-200 bg-warm-50',
  VALIDE: 'border-emerald-200 bg-emerald-50',
};

export default function PieceIdentiteCard({ pieceIdentite, identityStatus, typePieceIdentite = 'TITRE_SEJOUR' }) {
  if (!pieceIdentite) return null;

  const status = identityStatus?.status || 'MANQUANT';
  const days = identityStatus?.daysRemaining;
  const title = IDENTITY_DOC_LABELS[typePieceIdentite] || "Pièce d'identité";

  return (
    <Card className={clsx(BG[status] || BG.MANQUANT)}>
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <h3 className="font-bold text-earth-800">{title}</h3>
        <StatusBadge status={status} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
        <div>
          <p className="text-xs font-semibold text-earth-600">Numéro</p>
          <p className="font-medium text-earth-800">{pieceIdentite.numero || '—'}</p>
        </div>
        <div>
          <p className="text-xs font-semibold text-earth-600">Type / mention</p>
          <p className="font-medium text-earth-800">{pieceIdentite.typeLabel || pieceIdentite.type || '—'}</p>
        </div>
        <div>
          <p className="text-xs font-semibold text-earth-600">Date de délivrance</p>
          <p className="font-medium text-earth-800">{formatDate(pieceIdentite.dateDelivrance)}</p>
        </div>
        <div>
          <p className="text-xs font-semibold text-earth-600">Date d&apos;expiration</p>
          <p className="font-medium text-earth-800">{formatDate(pieceIdentite.dateExpiration)}</p>
        </div>
      </div>
      {days !== null && days !== undefined && (
        <p className={clsx(
          'mt-3 text-sm font-semibold',
          days < 0 ? 'text-red-700' : days <= 40 ? 'text-amber-700' : 'text-emerald-700',
        )}>
          {days < 0
            ? `Expiré depuis ${Math.abs(days)} jour(s)`
            : `${days} jour(s) restant(s) avant expiration`}
        </p>
      )}
    </Card>
  );
}
