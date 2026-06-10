import { NATIONALITES } from '../../constants/etapes';
import { TYPES_CONTRAT } from '../../constants/documents';

export default function TitulaireForm({ employee, onClose, onSave }) {
  const t = employee.titulaire || {};
  const ts = t.titreSejour || {};

  function handleSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    onSave({
      prenom: fd.get('prenom'),
      nom: fd.get('nom'),
      nationalite: fd.get('nationalite'),
      poste: fd.get('poste'),
      dateEmbauche: fd.get('dateEmbauche') || null,
      typeContrat: fd.get('typeContrat') || null,
      permisRequis: fd.get('permisRequis') === 'on',
      titreSejour: {
        numero: fd.get('numero'),
        type: fd.get('typeTitre'),
        dateDelivrance: fd.get('dateDelivrance') || null,
        dateExpiration: fd.get('dateExpiration') || null,
      },
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-y-auto">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-lg space-y-3 my-4"
      >
        <h3 className="font-black text-lg">Modifier le profil</h3>
        <p className="text-sm text-slate-600">{employee.prenom} {employee.nom}</p>

        <div className="grid grid-cols-2 gap-2">
          <input name="prenom" defaultValue={employee.prenom} className="border rounded-lg px-3 py-2 text-sm" placeholder="Prénom" />
          <input name="nom" defaultValue={employee.nom} className="border rounded-lg px-3 py-2 text-sm" placeholder="Nom" />
        </div>
        <input name="poste" defaultValue={employee.poste} className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="Poste" />
        <input name="nationalite" defaultValue={employee.nationalite} list="nat-list-tit" className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="Nationalité" />
        <datalist id="nat-list-tit">
          {NATIONALITES.map((n) => <option key={n} value={n} />)}
        </datalist>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-xs font-bold text-slate-500">Date d'embauche</label>
            <input name="dateEmbauche" type="date" defaultValue={t.dateEmbauche?.slice(0, 10) || ''} className="w-full border rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-500">Type de contrat</label>
            <select name="typeContrat" defaultValue={t.typeContrat || ''} className="w-full border rounded-lg px-3 py-2 text-sm">
              <option value="">—</option>
              {TYPES_CONTRAT.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm font-bold text-slate-700">
          <input name="permisRequis" type="checkbox" defaultChecked={t.permisRequis} />
          Permis de conduire requis
        </label>

        <hr className="border-slate-200" />
        <p className="font-black text-sm text-slate-800">Titre de séjour</p>
        <input name="numero" defaultValue={ts.numero} className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="Numéro du titre" />
        <input name="typeTitre" defaultValue={ts.type} className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="Type de titre" />
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-xs font-bold text-slate-500">Délivrance</label>
            <input name="dateDelivrance" type="date" defaultValue={ts.dateDelivrance?.slice(0, 10) || ''} className="w-full border rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-500">Expiration</label>
            <input name="dateExpiration" type="date" defaultValue={ts.dateExpiration?.slice(0, 10) || ''} className="w-full border rounded-lg px-3 py-2 text-sm" />
          </div>
        </div>

        <div className="flex gap-2 justify-end pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border font-bold">Annuler</button>
          <button type="submit" className="px-4 py-2 rounded-lg bg-green-500 text-white font-black">Enregistrer</button>
        </div>
      </form>
    </div>
  );
}
