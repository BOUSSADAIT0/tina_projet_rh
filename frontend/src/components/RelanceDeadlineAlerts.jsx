import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { listOverdueDeadlineAlerts } from '../constants/relanceDeadline';

export default function RelanceDeadlineAlerts({ employees, onSelectEmployee }) {
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  const alerts = listOverdueDeadlineAlerts(employees);
  if (alerts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[min(100vw-2rem,22rem)]">
      {alerts.map((alert) => (
        <button
          key={`${alert.employeeId}-${alert.stepKey}`}
          type="button"
          onClick={() => onSelectEmployee?.(alert.employeeId)}
          className="flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-left shadow-lg shadow-red-900/10 hover:bg-red-100 transition focus-ring"
        >
          <AlertTriangle className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
          <div className="min-w-0">
            <p className="text-sm font-bold text-red-900">
              Délai dépassé — {alert.stepLabel}
            </p>
            <p className="text-sm text-red-800 mt-0.5">
              {alert.prenom} {alert.nom}
            </p>
            <p className="text-xs text-red-700 mt-1">
              {alert.daysOverdue} jour{alert.daysOverdue > 1 ? 's' : ''} de retard — validez l&apos;étape pour fermer l&apos;alerte
            </p>
          </div>
        </button>
      ))}
    </div>
  );
}
