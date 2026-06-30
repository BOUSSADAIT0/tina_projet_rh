import clsx from 'clsx';
import { ETAPES, isEtapeLocked } from '../constants/etapes';
import Card from './ui/Card';

function stepClasses(active, done, locked, available) {
  if (active) {
    return 'bg-gradient-to-b from-brand-500 to-brand-600 text-white border border-white/80 shadow-md shadow-brand-500/30';
  }
  if (done) {
    return 'bg-gradient-to-b from-emerald-500 to-emerald-600 text-white';
  }
  if (locked) {
    return 'bg-warm-100 text-earth-600 border border-warm-200';
  }
  if (available) {
    return 'bg-brand-50 text-brand-800 border border-brand-200';
  }
  return 'bg-white text-earth-800 border border-warm-200';
}

export default function Stepper({ employee, onStepClick, hint }) {
  if (!employee) return null;

  const etapeCourante = employee.etapeCourante;

  return (
    <Card>
      <h3 className="text-sm font-bold text-earth-800 mb-3">Étapes</h3>
      <div className="flex flex-wrap gap-2">
        {ETAPES.map((step, i) => {
          const active = step.key === etapeCourante;
          const done = employee.etapes?.[step.key]?.done;
          const locked = isEtapeLocked(employee.etapes, i);
          const available = !locked && !done && !active;

          return (
            <button
              key={step.key}
              type="button"
              onClick={() => onStepClick(step.key, locked)}
              className={clsx(
                'rounded-full px-4 py-2.5 text-sm font-semibold transition min-h-[44px] focus-ring',
                stepClasses(active, done, locked, available),
              )}
            >
              {locked ? '🔒 ' : ''}{step.label}
            </button>
          );
        })}
      </div>
      {hint && <p className="mt-3 text-sm font-medium text-earth-600">{hint}</p>}
    </Card>
  );
}
