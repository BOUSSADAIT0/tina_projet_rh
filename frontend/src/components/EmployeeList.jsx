import clsx from 'clsx';
import { labelEtape, lastDoneOrOpen } from '../constants/etapes';
import { isEmployeeDeadlineOverdue } from '../constants/relanceDeadline';
import Badge from './ui/Badge';
import EmptyState from './ui/EmptyState';

function initials(prenom, nom) {
  return `${(prenom || '?')[0]}${(nom || '?')[0]}`.toUpperCase();
}

export default function EmployeeList({
  employees,
  selectedId,
  onSelect,
  onEdit,
  onDelete,
  listClassName,
}) {
  if (employees.length === 0) {
    return <EmptyState title="Aucun employé" description="Ajoutez un profil ci-dessous." />;
  }

  return (
    <ul className={clsx('overflow-y-auto space-y-1 min-h-0 max-h-[min(40vh,300px)] shrink-0', listClassName)}>
      {employees.map((emp) => {
        const etapeKey = lastDoneOrOpen(emp.etapes);
        const done = emp.etapes?.[etapeKey]?.done;
        const overdue = isEmployeeDeadlineOverdue(emp);
        const active = selectedId === emp.id;
        return (
          <li key={emp.id}>
            <button
              type="button"
              onClick={() => onSelect(emp)}
              className={clsx(
                'w-full text-left px-3 py-2.5 rounded-xl text-sm transition focus-ring min-h-[44px]',
                active
                  ? 'bg-brand-50 border border-brand-300 text-earth-800'
                  : 'bg-white border border-warm-200 hover:bg-warm-50 text-earth-800',
              )}
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-warm-100 text-xs font-bold text-earth-700">
                  {initials(emp.prenom, emp.nom)}
                </span>
                <div className="min-w-0 flex-1">
                  <span className="font-semibold block truncate">
                    {done ? '✅ ' : ''}{overdue ? '⚠️ ' : ''}{emp.prenom} {emp.nom}
                  </span>
                  <Badge className="mt-1">{labelEtape(etapeKey)}</Badge>
                </div>
              </div>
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
