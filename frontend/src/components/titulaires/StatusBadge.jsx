import { STATUS_LABELS, STATUS_COLORS } from '../../constants/documents';

export default function StatusBadge({ status, className = '' }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-black ${STATUS_COLORS[status] || STATUS_COLORS.MANQUANT} ${className}`}>
      {STATUS_LABELS[status] || status}
    </span>
  );
}
