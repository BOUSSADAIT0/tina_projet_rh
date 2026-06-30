import clsx from 'clsx';
import EmptyState from '../ui/EmptyState';

const DOT_COLORS = {
  EXPIRE: 'bg-red-500',
  A_RENOUVELER: 'bg-amber-500',
  MANQUANT: 'bg-stone-400',
  VALIDE: 'bg-emerald-500',
};

export default function TitulaireList({ titulaires, selectedId, onSelect, onEdit, onDelete }) {
  if (titulaires.length === 0) {
    return <EmptyState title="Aucun titulaire" />;
  }

  return (
    <ul className="flex-1 overflow-y-auto space-y-1 min-h-0">
      {titulaires.map((emp) => {
        const active = selectedId === emp.id;
        const level = emp.titulaire?._alertLevel || 'VALIDE';
        return (
          <li key={emp.id}>
            <button
              type="button"
              onClick={() => onSelect(emp)}
              className={clsx(
                'w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold transition flex items-center gap-2 min-h-[44px] focus-ring',
                active
                  ? 'bg-emerald-50 border border-emerald-300 text-earth-800'
                  : 'bg-white border border-warm-200 hover:bg-warm-50 text-earth-800',
              )}
            >
              <span className={clsx('w-2.5 h-2.5 rounded-full shrink-0', DOT_COLORS[level])} />
              <span className="truncate">{emp.prenom} {emp.nom}</span>
            </button>
            {(onEdit || onDelete) && (
              <div className="flex gap-2 px-2 mt-0.5">
                {onEdit && (
                  <button
                    type="button"
                    onClick={() => onEdit(emp)}
                    className="text-xs text-brand-600 hover:underline focus-ring rounded"
                  >
                    Modifier
                  </button>
                )}
                {onDelete && (
                  <button
                    type="button"
                    onClick={() => onDelete(emp)}
                    className="text-xs text-red-600 hover:underline focus-ring rounded"
                  >
                    Supprimer
                  </button>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
