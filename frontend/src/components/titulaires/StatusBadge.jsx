import { STATUS_LABELS } from '../../constants/documents';
import Badge from '../ui/Badge';

export default function StatusBadge({ status, className = '' }) {
  return (
    <Badge status={status} className={className}>
      {STATUS_LABELS[status] || status}
    </Badge>
  );
}
