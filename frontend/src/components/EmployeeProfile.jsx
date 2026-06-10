import { labelEtape, lastDoneOrOpen } from '../constants/etapes';

function formatDate(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR');
}

export default function EmployeeProfile({ employee, onEdit }) {
  if (!employee) {
    return (
      <div className="rounded-2xl border-2 border-blue-200 bg-blue-50 p-4">
        <p className="text-slate-500 font-bold">Sélectionnez un employé</p>
      </div>
    );
  }

  const etapeAvancement = lastDoneOrOpen(employee.etapes);

  return (
    <div className="rounded-2xl border-2 border-blue-300 bg-blue-50 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-black text-slate-900">
          {employee.prenom} {employee.nom}
        </h2>
        <span className="rounded-full bg-gradient-to-r from-slate-900 to-slate-950 text-white font-black text-sm px-4 py-2 shadow-lg border-2 border-white/25">
          {labelEtape(etapeAvancement)}
        </span>
        <button
          type="button"
          onClick={() => onEdit(employee)}
          className="ml-auto rounded-xl bg-blue-100 text-blue-600 font-black px-3 py-2 text-sm hover:bg-blue-200"
        >
          ✎ Modifier
        </button>
      </div>
      <p className="mt-2 text-sm font-bold text-slate-600">
        Poste : {employee.poste || '—'}
        {'  •  '}
        Nationalité : {employee.nationalite || '—'}
        {'  •  '}
        Naissance : {formatDate(employee.dateNaissance)}
      </p>
    </div>
  );
}
