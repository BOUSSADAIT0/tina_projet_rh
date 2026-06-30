import Badge from '../ui/Badge';

export default function AlertSummary({ alertes }) {
  if (!alertes) return null;

  const items = [
    { key: 'expires', label: 'Expirés', count: alertes.expires, status: 'EXPIRE' },
    { key: 'aRenouveler', label: 'À renouveler', count: alertes.aRenouveler, status: 'A_RENOUVELER' },
    { key: 'manquants', label: 'Manquants', count: alertes.manquants, status: 'MANQUANT' },
  ];

  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <div
          key={item.key}
          className="rounded-xl border border-warm-200 bg-white px-3 py-2 text-center min-w-[90px] shadow-card"
        >
          <p className="text-lg font-bold text-earth-800">{item.count}</p>
          <Badge status={item.status} className="mt-1">{item.label}</Badge>
        </div>
      ))}
    </div>
  );
}
