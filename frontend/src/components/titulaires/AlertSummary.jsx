import { STATUS_COLORS } from '../../constants/documents';

export default function AlertSummary({ alertes }) {
  if (!alertes) return null;

  const items = [
    { key: 'expires', label: 'Expirés', count: alertes.expires, color: STATUS_COLORS.EXPIRE },
    { key: 'aRenouveler', label: 'À renouveler', count: alertes.aRenouveler, color: STATUS_COLORS.A_RENOUVELER },
    { key: 'manquants', label: 'Manquants', count: alertes.manquants, color: STATUS_COLORS.MANQUANT },
  ];

  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <div
          key={item.key}
          className={`rounded-xl border px-3 py-2 text-center min-w-[90px] ${item.color}`}
        >
          <p className="text-lg font-black">{item.count}</p>
          <p className="text-xs font-bold">{item.label}</p>
        </div>
      ))}
    </div>
  );
}
