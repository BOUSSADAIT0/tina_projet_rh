import { User } from 'lucide-react';
import { titulairePhotoUrl } from '../../api';

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR');
}

export default function TitulaireProfile({ employee, onEdit, onPhotoUpload }) {
  if (!employee?.titulaire) {
    return (
      <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 p-4">
        <p className="text-slate-500 font-bold">Sélectionnez un titulaire</p>
      </div>
    );
  }

  const t = employee.titulaire;
  const photoSrc = t.photo ? `${titulairePhotoUrl(employee.id)}?t=${Date.now()}` : null;

  return (
    <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-4">
      <div className="flex flex-wrap items-start gap-4">
        <div className="relative shrink-0">
          <div className="w-20 h-20 rounded-2xl border-2 border-white shadow-md overflow-hidden bg-slate-200 flex items-center justify-center">
            {photoSrc ? (
              <img src={photoSrc} alt="" className="w-full h-full object-cover" />
            ) : (
              <User className="w-10 h-10 text-slate-400" />
            )}
          </div>
          <label className="absolute -bottom-1 -right-1 cursor-pointer rounded-lg bg-white border border-slate-200 px-2 py-0.5 text-xs font-bold text-slate-600 hover:bg-slate-50 shadow-sm">
            Photo
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onPhotoUpload(f);
                e.target.value = '';
              }}
            />
          </label>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-black text-slate-900">
              {employee.prenom} {employee.nom}
            </h2>
            <button
              type="button"
              onClick={() => onEdit(employee)}
              className="ml-auto rounded-xl bg-emerald-100 text-emerald-700 font-black px-3 py-2 text-sm hover:bg-emerald-200"
            >
              ✎ Modifier
            </button>
          </div>
          <p className="mt-2 text-sm font-bold text-slate-600">
            Nationalité : {employee.nationalite || '—'}
            {'  •  '}
            Embauche : {formatDate(t.dateEmbauche)}
            {'  •  '}
            Contrat : {t.typeContrat || '—'}
          </p>
        </div>
      </div>
    </div>
  );
}
