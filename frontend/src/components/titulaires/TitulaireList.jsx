import clsx from 'clsx';
import { STATUS_COLORS } from '../../constants/documents';

const DOT_COLORS = {
  EXPIRE: 'bg-red-500',
  A_RENOUVELER: 'bg-orange-500',
  MANQUANT: 'bg-slate-400',
  VALIDE: 'bg-green-500',
};

export default function TitulaireList({ titulaires, selectedId, onSelect }) {
  return (
    <ul className="flex-1 overflow-y-auto space-y-1 min-h-0">
      {titulaires.length === 0 && (
        <li className="text-sm text-slate-500 px-2 py-4">Aucun titulaire</li>
      )}
      {titulaires.map((emp) => {
        const active = selectedId === emp.id;
        const level = emp.titulaire?._alertLevel || 'VALIDE';
        return (
          <li key={emp.id}>
            <button
              type="button"
              onClick={() => onSelect(emp)}
              className={clsx(
                'w-full text-left px-3 py-2.5 rounded-xl text-sm font-bold transition flex items-center gap-2',
                active
                  ? 'bg-emerald-100 border-2 border-emerald-400 text-slate-900'
                  : 'bg-white border border-slate-200 hover:bg-slate-50 text-slate-800',
              )}
            >
              <span className={clsx('w-2.5 h-2.5 rounded-full shrink-0', DOT_COLORS[level])} />
              <span className="truncate">{emp.prenom} {emp.nom}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
