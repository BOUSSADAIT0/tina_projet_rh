import { useCallback, useEffect, useState } from 'react';
import EmployeeList from '../components/EmployeeList';
import EmployeeForm from '../components/EmployeeForm';
import EmployeeProfile from '../components/EmployeeProfile';
import Stepper from '../components/Stepper';
import StepLinkPanel from '../components/StepLinkPanel';
import StepComment from '../components/StepComment';
import DocumentsPanel from '../components/DocumentsPanel';
import { NATIONALITES } from '../constants/etapes';
import {
  fetchEmployees,
  fetchEmployee,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  setEtapeCourante,
  updateEtape,
  fetchDocuments,
  uploadDocuments,
  downloadRelance,
} from '../api';

function EditProfileModal({ employee, onClose, onSave }) {
  const [prenom, setPrenom] = useState(employee.prenom);
  const [nom, setNom] = useState(employee.nom);
  const [poste, setPoste] = useState(employee.poste);
  const [nationalite, setNationalite] = useState(employee.nationalite);
  const [dateNaissance, setDateNaissance] = useState(employee.dateNaissance || '');

  async function handleOk(e) {
    e.preventDefault();
    await onSave({
      prenom,
      nom,
      poste,
      nationalite,
      dateNaissance: dateNaissance || null,
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={handleOk}
        className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md space-y-3"
      >
        <h3 className="font-black text-lg">Modifier profil</h3>
        <p className="text-sm text-slate-600">{employee.prenom} {employee.nom}</p>
        <input className="w-full border rounded-lg px-3 py-2" value={prenom} onChange={(e) => setPrenom(e.target.value)} placeholder="Prénom" />
        <input className="w-full border rounded-lg px-3 py-2" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Nom" />
        <input className="w-full border rounded-lg px-3 py-2" value={poste} onChange={(e) => setPoste(e.target.value)} placeholder="Poste" />
        <input className="w-full border rounded-lg px-3 py-2" list="nat-list" value={nationalite} onChange={(e) => setNationalite(e.target.value)} placeholder="Nationalité" />
        <datalist id="nat-list">
          {NATIONALITES.map((n) => <option key={n} value={n} />)}
        </datalist>
        <input type="date" className="w-full border rounded-lg px-3 py-2" value={dateNaissance} onChange={(e) => setDateNaissance(e.target.value)} />
        <div className="flex gap-2 justify-end pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border font-bold">Annuler</button>
          <button type="submit" className="px-4 py-2 rounded-lg bg-green-500 text-white font-black">OK</button>
        </div>
      </form>
    </div>
  );
}

export default function SuiviRH() {
  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [etapeDocs, setEtapeDocs] = useState('');
  const [documents, setDocuments] = useState([]);
  const [hint, setHint] = useState('');
  const [loading, setLoading] = useState(true);
  const [editTarget, setEditTarget] = useState(null);
  const [error, setError] = useState('');

  const loadList = useCallback(async (q = search) => {
    const list = await fetchEmployees(q, { parcours: 'demarches' });
    setEmployees(list);
    return list;
  }, [search]);

  const loadSelected = useCallback(async (id) => {
    if (!id) {
      setSelected(null);
      return;
    }
    const emp = await fetchEmployee(id);
    setSelected(emp);
    setEtapeDocs(emp.etapeCourante);
  }, []);

  const loadDocs = useCallback(async (id, etape) => {
    if (!id || !etape) {
      setDocuments([]);
      return;
    }
    const docs = await fetchDocuments(id, etape);
    setDocuments(docs);
  }, []);

  useEffect(() => {
    loadList()
      .then((list) => {
        if (list.length > 0) loadSelected(list[0].id);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      loadList(search).catch((e) => setError(e.message));
    }, 200);
    return () => clearTimeout(t);
  }, [search, loadList]);

  useEffect(() => {
    if (selected && etapeDocs) {
      loadDocs(selected.id, etapeDocs).catch((e) => setError(e.message));
    }
  }, [selected?.id, etapeDocs, loadDocs]);

  async function handleSelect(emp) {
    setHint('');
    setError('');
    await loadSelected(emp.id);
  }

  async function handleAdd(data) {
    setError('');
    const created = await createEmployee(data);
    await loadList('');
    setSearch('');
    await loadSelected(created.id);
    setHint('Profil ajouté ✅');
  }

  async function handleDelete(emp) {
    if (!window.confirm(`Supprimer ${emp.prenom} ${emp.nom} ?`)) return;
    await deleteEmployee(emp.id);
    const list = await loadList(search);
    if (selected?.id === emp.id) {
      await loadSelected(list[0]?.id);
    }
  }

  async function handleStepClick(key, locked) {
    if (!selected) return;
    if (locked) {
      setHint('Étape bloquée 🔒 : validez l\'étape précédente ✅');
      return;
    }
    const updated = await setEtapeCourante(selected.id, key);
    setSelected(updated);
    setEtapeDocs(key);
    setHint('');
  }

  async function handleSaveLien(lien) {
    if (!selected) return;
    const key = selected.etapeCourante;
    const updated = await updateEtape(selected.id, key, { lien });
    setSelected(updated);
  }

  async function handleToggleDone(done) {
    if (!selected) return;
    const key = selected.etapeCourante;
    try {
      const updated = await updateEtape(selected.id, key, { done });
      setSelected(updated);
      await loadList(search);
      if (!done) setHint('');
    } catch (e) {
      setHint(e.message);
    }
  }

  async function handleSaveComment(text) {
    if (!selected) return;
    const key = selected.etapeCourante;
    const updated = await updateEtape(selected.id, key, { commentaire: text });
    setSelected(updated);
  }

  async function handleRelance() {
    if (!selected) return;
    try {
      await downloadRelance(selected.id, selected.etapeCourante);
      setHint('Mail téléchargé ✅ (ouvrez relance_AT.eml avec Outlook)');
    } catch (e) {
      setHint(e.message);
    }
  }

  async function handleUpload(files) {
    if (!selected || !etapeDocs) return;
    const result = await uploadDocuments(selected.id, etapeDocs, files);
    await loadDocs(selected.id, etapeDocs);
    setHint(`Ajoutés ✅ : ${result.files?.length || files.length} fichier(s)`);
  }

  if (loading) {
    return <div className="p-8 text-center font-bold text-slate-500">Chargement…</div>;
  }

  return (
    <div className="h-[calc(100vh-88px)] flex flex-col lg:flex-row gap-3 p-3 overflow-hidden">
      <aside className="lg:w-[360px] flex flex-col gap-3 min-h-0 shrink-0">
        <p className="text-sm font-black text-slate-900">Employés</p>
        <input
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          placeholder="Rechercher (nom, prénom, poste, nationalité)…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <EmployeeList
          employees={employees}
          selectedId={selected?.id}
          onSelect={handleSelect}
          onEdit={setEditTarget}
          onDelete={handleDelete}
        />
        <EmployeeForm onAdd={handleAdd} disabled={false} />
      </aside>

      <section className="flex-1 overflow-y-auto space-y-3 min-h-0 pr-1">
        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-2 text-sm font-bold">
            {error}
            <span className="block text-xs font-normal mt-1">
              Vérifiez que MongoDB et le backend tournent (port 3002).
            </span>
          </div>
        )}

        <EmployeeProfile employee={selected} onEdit={setEditTarget} />
        <Stepper employee={selected} onStepClick={handleStepClick} hint={hint} />
        <StepLinkPanel
          employee={selected}
          onSaveLien={handleSaveLien}
          onHint={setHint}
        />
        <StepComment
          employee={selected}
          onToggleDone={handleToggleDone}
          onSaveComment={handleSaveComment}
          onRelance={handleRelance}
          hint={hint}
          setHint={setHint}
        />
        <DocumentsPanel
          employee={selected}
          etapeDocs={etapeDocs}
          onEtapeDocsChange={setEtapeDocs}
          documents={documents}
          onUpload={handleUpload}
          hint={hint}
        />
      </section>

      {editTarget && (
        <EditProfileModal
          employee={editTarget}
          onClose={() => setEditTarget(null)}
          onSave={async (data) => {
            const updated = await updateEmployee(editTarget.id, data);
            if (selected?.id === editTarget.id) setSelected(updated);
            await loadList(search);
          }}
        />
      )}
    </div>
  );
}
