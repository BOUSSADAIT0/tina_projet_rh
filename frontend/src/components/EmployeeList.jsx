import clsx from 'clsx';
import { labelEtape, lastDoneOrOpen } from '../constants/etapes';

export default function EmployeeList({
  employees,
  selectedId,
  onSelect,
  onEdit,
  onDelete,
}) {
  return (
    <ul className="flex-1 overflow-y-auto space-y-1 min-h-0">
      {employees.length === 0 && (
        <li className="text-sm text-slate-500 px-2 py-4">Aucun employé</li>
      )}
      {employees.map((emp) => {
        const etapeKey = lastDoneOrOpen(emp.etapes);
        const done = emp.etapes?.[etapeKey]?.done;
        const active = selectedId === emp.id;
        return (
          <li key={emp.id}>
            <button
              type="button"
              onClick={() => onSelect(emp)}
              onContextMenu={(e) => {
                e.preventDefault();
              }}
              className={clsx(
                'w-full text-left px-3 py-2.5 rounded-xl text-sm font-bold transition',
                active
                  ? 'bg-blue-100 border-2 border-blue-400 text-slate-900'
                  : 'bg-white border border-slate-200 hover:bg-slate-50 text-slate-800'
              )}
            >
              <span>{done ? '✅ ' : ''}{emp.prenom} {emp.nom}</span>
              <span className="block text-xs text-slate-500 mt-0.5">
                {labelEtape(etapeKey)}
              </span>
            </button>
            <div className="flex gap-1 px-1 mt-0.5">
              <button
                type="button"
                onClick={() => onEdit(emp)}
                className="text-xs text-blue-600 hover:underline"
              >
                Modifier
              </button>
              <button
                type="button"
                onClick={() => onDelete(emp)}
                className="text-xs text-red-600 hover:underline"
              >
                Supprimer
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
