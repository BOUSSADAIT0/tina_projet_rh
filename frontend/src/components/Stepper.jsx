import clsx from 'clsx';
import { ETAPES, isEtapeLocked } from '../constants/etapes';

function stepClasses(active, done, locked, available) {
  if (active) {
    return 'bg-gradient-to-b from-rose-500 to-violet-600 text-white border-2 border-white/85 shadow-lg shadow-rose-500/40';
  }
  if (done) {
    return 'bg-gradient-to-b from-green-500 to-green-600 text-white';
  }
  if (locked) {
    return 'bg-slate-200 text-slate-500 border-2 border-slate-300';
  }
  if (available) {
    return 'bg-orange-50 text-orange-900 border-2 border-orange-300';
  }
  return 'bg-slate-100 text-slate-900 border-2 border-slate-300';
}

export default function Stepper({ employee, onStepClick, hint }) {
  if (!employee) return null;

  const etapeCourante = employee.etapeCourante;

  return (
    <div className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="text-sm font-black text-slate-900 mb-3">Étapes</h3>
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
                'rounded-full px-4 py-2.5 text-sm font-black transition min-h-[40px]',
                stepClasses(active, done, locked, available)
              )}
            >
              {locked ? '🔒 ' : ''}{step.label}
            </button>
          );
        })}
      </div>
      {hint && <p className="mt-3 text-sm font-bold text-slate-600">{hint}</p>}
    </div>
  );
}
