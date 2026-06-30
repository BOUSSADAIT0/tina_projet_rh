import { useEffect, useState } from 'react';
import { Clock, AlertTriangle } from 'lucide-react';
import clsx from 'clsx';
import { computeDeadlineStatus, isDeadlineStep } from '../constants/relanceDeadline';

export default function RelanceDeadlineTimer({ employee }) {
  const [, setTick] = useState(0);

  const etape = employee?.etapeCourante;
  const step = employee?.etapes?.[etape];
  const status = isDeadlineStep(etape) ? computeDeadlineStatus(step) : { started: false };

  useEffect(() => {
    if (!status.started) return undefined;
    const id = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(id);
  }, [status.started, etape, step?.deadlineStartedAt]);

  if (!status.started) return null;

  const overdue = status.isOverdue;

  return (
    <div
      className={clsx(
        'inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold',
        overdue
          ? 'bg-red-50 text-red-800 border border-red-200'
          : 'bg-amber-50 text-amber-900 border border-amber-200',
      )}
    >
      {overdue ? (
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
      ) : (
        <Clock className="h-3.5 w-3.5 shrink-0" />
      )}
      {overdue
        ? `En retard de ${status.daysOverdue} jour${status.daysOverdue > 1 ? 's' : ''}`
        : `Il reste ${status.daysRemaining} jour${status.daysRemaining > 1 ? 's' : ''}`}
    </div>
  );
}
