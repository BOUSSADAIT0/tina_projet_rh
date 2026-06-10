import { useState } from 'react';
import { NATIONALITES } from '../constants/etapes';

export default function EmployeeForm({ onAdd, disabled }) {
  const [prenom, setPrenom] = useState('');
  const [nom, setNom] = useState('');
  const [poste, setPoste] = useState('');
  const [nationalite, setNationalite] = useState('');
  const [dateNaissance, setDateNaissance] = useState('');
  const [natSuggestions, setNatSuggestions] = useState(NATIONALITES);
  const [showNat, setShowNat] = useState(false);

  function filterNat(value) {
    const s = value.trim().toLowerCase();
    if (!s) {
      setNatSuggestions(NATIONALITES);
      return;
    }
    setNatSuggestions(NATIONALITES.filter((n) => n.toLowerCase().startsWith(s)));
    setShowNat(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    await onAdd({
      prenom: prenom.trim() || 'INCONNU',
      nom: nom.trim() || 'INCONNU',
      poste: poste.trim() || '—',
      nationalite: nationalite.trim() || '—',
      dateNaissance: dateNaissance || null,
    });
    setPrenom('');
    setNom('');
    setPoste('');
    setNationalite('');
    setDateNaissance('');
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border-2 border-slate-200 bg-white p-3 shadow-sm space-y-2"
    >
      <p className="text-sm font-black text-slate-900">Nouveau profil</p>
      <input
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        placeholder="Prénom"
        value={prenom}
        onChange={(e) => setPrenom(e.target.value)}
      />
      <input
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        placeholder="Nom"
        value={nom}
        onChange={(e) => setNom(e.target.value)}
      />
      <input
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        placeholder="Poste"
        value={poste}
        onChange={(e) => setPoste(e.target.value)}
      />
      <div className="relative">
        <input
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          placeholder="Nationalité"
          value={nationalite}
          onChange={(e) => {
            setNationalite(e.target.value);
            filterNat(e.target.value);
          }}
          onFocus={() => setShowNat(true)}
          onBlur={() => setTimeout(() => setShowNat(false), 150)}
        />
        {showNat && natSuggestions.length > 0 && (
          <ul className="absolute z-10 w-full mt-1 bg-white border rounded-lg shadow max-h-32 overflow-y-auto">
            {natSuggestions.map((n) => (
              <li key={n}>
                <button
                  type="button"
                  className="w-full text-left px-3 py-1.5 text-sm hover:bg-slate-100"
                  onMouseDown={() => {
                    setNationalite(n);
                    setShowNat(false);
                  }}
                >
                  {n}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <input
        type="date"
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        value={dateNaissance}
        onChange={(e) => setDateNaissance(e.target.value)}
      />
      <button
        type="submit"
        disabled={disabled}
        className="w-full rounded-xl bg-green-500 text-white font-black py-2.5 hover:bg-green-600 disabled:opacity-50"
      >
        Ajouter
      </button>
    </form>
  );
}
