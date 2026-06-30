import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import EmployeeList from '../components/EmployeeList';
import EmployeeForm from '../components/EmployeeForm';
import EmployeeProfile from '../components/EmployeeProfile';
import Stepper from '../components/Stepper';
import StepLinkPanel from '../components/StepLinkPanel';
import StepComment from '../components/StepComment';
import DocumentsPanel from '../components/DocumentsPanel';
import RelanceDeadlineAlerts from '../components/RelanceDeadlineAlerts';
import PageHeader from '../components/ui/PageHeader';
import Modal, { ModalFooter } from '../components/ui/Modal';
import Input, { Select } from '../components/ui/Input';
import { useAuth } from '../context/AuthContext';
import { NATIONALITES } from '../constants/etapes';
import { validateEmployeeProfile } from '../utils/employeeValidation';
import {
  fetchEmployees,
  fetchEmployee,
  fetchDepartments,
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
  const [email, setEmail] = useState(employee.email || '');
  const [telephone, setTelephone] = useState(employee.telephone || '');
  const [dateNaissance, setDateNaissance] = useState(employee.dateNaissance?.slice?.(0, 10) || employee.dateNaissance || '');
  const [departmentId, setDepartmentId] = useState(employee.departmentId || 'DEPT_BTP');
  const [hireDate, setHireDate] = useState(employee.hireDate?.slice?.(0, 10) || employee.hireDate || '');
  const [terminationDate, setTerminationDate] = useState(employee.terminationDate?.slice?.(0, 10) || employee.terminationDate || '');
  const [dossierStatus, setDossierStatus] = useState(employee.dossierStatus || 'EN_COURS');
  const [departments, setDepartments] = useState([]);
  const [formErrors, setFormErrors] = useState([]);

  useEffect(() => {
    fetchDepartments().then(setDepartments).catch(() => {});
  }, []);

  async function handleOk(e) {
    e.preventDefault();
    const payload = {
      prenom: prenom.trim(),
      nom: nom.trim(),
      poste: poste.trim(),
      nationalite: nationalite.trim(),
      email: email.trim(),
      telephone: telephone.trim(),
      dateNaissance,
      departmentId,
      hireDate,
      dossierStatus,
    };
    const validation = validateEmployeeProfile(payload);
    if (!validation.ok) {
      setFormErrors(validation.errors);
      return;
    }
    setFormErrors([]);
    try {
      await onSave({
        ...payload,
        terminationDate: terminationDate || null,
      });
      onClose();
    } catch (err) {
      setFormErrors([err.message || 'Erreur lors de la mise à jour']);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Modifier profil"
      subtitle={`${employee.prenom} ${employee.nom}`}
      footer={
        <ModalFooter formId="edit-profile-form" onCancel={onClose} submitLabel="OK" />
      }
    >
      <form id="edit-profile-form" onSubmit={handleOk} className="space-y-3">
        {formErrors.length > 0 && (
          <ul className="text-xs text-red-700 space-y-1 list-disc pl-4">
            {formErrors.map((msg) => (
              <li key={msg}>{msg}</li>
            ))}
          </ul>
        )}
        <Input value={prenom} onChange={(e) => setPrenom(e.target.value)} placeholder="Prénom *" required />
        <Input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Nom *" required />
        <Input value={poste} onChange={(e) => setPoste(e.target.value)} placeholder="Poste *" required />
        <Input
          list="nat-list"
          value={nationalite}
          onChange={(e) => setNationalite(e.target.value)}
          placeholder="Nationalité *"
          required
        />
        <datalist id="nat-list">
          {NATIONALITES.map((n) => <option key={n} value={n} />)}
        </datalist>
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="E-mail *"
          required
        />
        <Input
          type="tel"
          value={telephone}
          onChange={(e) => setTelephone(e.target.value)}
          placeholder="Téléphone"
        />
        <Input
          type="date"
          label="Naissance *"
          value={dateNaissance}
          onChange={(e) => setDateNaissance(e.target.value)}
          required
        />
        <Select label="Département *" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} required>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </Select>
        <Input type="date" label="Embauche *" value={hireDate} onChange={(e) => setHireDate(e.target.value)} required />
        <Input type="date" label="Fin de contrat" value={terminationDate} onChange={(e) => setTerminationDate(e.target.value)} />
        <Select label="Statut dossier *" value={dossierStatus} onChange={(e) => setDossierStatus(e.target.value)} required>
          <option value="EN_COURS">En cours</option>
          <option value="COMPLET">Complet</option>
          <option value="SORTI">Sorti</option>
        </Select>
      </form>
    </Modal>
  );
}

export default function SuiviRH() {
  const { isReadOnly, isAdmin } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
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
    if (selected?.etapeCourante) {
      loadDocs(selected.id, selected.etapeCourante).catch((e) => setError(e.message));
    } else {
      setDocuments([]);
    }
  }, [selected?.id, selected?.etapeCourante, loadDocs]);

  async function handleSelect(emp) {
    setHint('');
    setError('');
    await loadSelected(emp.id);
  }

  async function handleAdd(data) {
    setError('');
    try {
      const created = await createEmployee(data);
      await loadList('');
      setSearch('');
      await loadSelected(created.id);
      setHint('Profil ajouté ✅');
    } catch (e) {
      setError(e.message);
      throw e;
    }
  }

  async function handleDelete(emp) {
    if (!window.confirm(`Supprimer la démarche de ${emp.prenom} ${emp.nom} ? Cette action est irréversible.`)) return;
    setError('');
    try {
      await deleteEmployee(emp.id);
      const list = await loadList(search);
      if (selected?.id === emp.id) {
        await loadSelected(list[0]?.id);
      }
      setHint('Profil supprimé');
    } catch (e) {
      setError(e.message);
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
    setHint('');
  }

  async function handleSaveLien(lien) {
    if (!selected) return;
    const key = selected.etapeCourante;
    const updated = await updateEtape(selected.id, key, { lien });
    setSelected(updated);
    await loadList(search);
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
      const updated = await fetchEmployee(selected.id);
      setSelected(updated);
      await loadList(search);
      setHint('Mail téléchargé ✅ (ouvrez relance_AT.eml avec Outlook)');
    } catch (e) {
      setHint(e.message);
    }
  }

  async function handleUpload(files) {
    if (!selected?.etapeCourante) return;
    const etape = selected.etapeCourante;
    const result = await uploadDocuments(selected.id, etape, files);
    await loadDocs(selected.id, etape);
    setHint(`Ajoutés ✅ : ${result.files?.length || files.length} fichier(s)`);
  }

  if (loading) {
    return <div className="p-8 text-center text-sm font-semibold text-earth-600">Chargement…</div>;
  }

  return (
    <div className="h-full flex flex-col lg:flex-row gap-3 p-3 md:p-4 overflow-hidden">
      <aside className="lg:w-[360px] flex flex-col gap-3 min-h-0 shrink-0 overflow-y-auto pr-1">
        <PageHeader
          title="Démarches"
          className="!mb-2"
        />
        <Input
          placeholder="Rechercher (nom, prénom, poste, nationalité)…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <EmployeeList
          employees={employees}
          selectedId={selected?.id}
          onSelect={handleSelect}
          onEdit={isReadOnly ? null : setEditTarget}
          onDelete={isAdmin ? handleDelete : null}
        />
        <EmployeeForm onAdd={handleAdd} disabled={isReadOnly} />
      </aside>

      <section className="flex-1 overflow-y-auto space-y-3 min-h-0 pr-1">
        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-2 text-sm">
            {error}
            <span className="block text-xs font-normal mt-1 text-red-600">
              Vérifiez que PostgreSQL et le backend tournent (port 3002).
            </span>
          </div>
        )}

        <EmployeeProfile
          employee={selected}
          onEdit={isReadOnly ? null : setEditTarget}
          onDelete={isAdmin ? handleDelete : null}
        />
        {selected && (
          <Link
            to={`/personnel/${selected.id}`}
            className="inline-flex items-center gap-1 text-sm text-brand-600 hover:underline"
          >
            <ExternalLink className="w-4 h-4" />
            Fiche complète
          </Link>
        )}
        <Stepper employee={selected} onStepClick={handleStepClick} hint={hint} />
        <StepLinkPanel
          employee={selected}
          onSaveLien={isReadOnly ? null : handleSaveLien}
          onHint={setHint}
        />
        <StepComment
          employee={selected}
          onToggleDone={isReadOnly ? null : handleToggleDone}
          onSaveComment={isReadOnly ? null : handleSaveComment}
          onRelance={isReadOnly ? null : handleRelance}
          hint={hint}
          setHint={setHint}
        />
        <DocumentsPanel
          employee={selected}
          documents={documents}
          onUpload={isReadOnly ? null : handleUpload}
          readOnly={isReadOnly}
          hint={hint}
        />
      </section>

      {editTarget && (
        <EditProfileModal
          employee={editTarget}
          onClose={() => setEditTarget(null)}
          onSave={async (data) => {
            try {
              const updated = await updateEmployee(editTarget.id, data);
              if (selected?.id === editTarget.id) setSelected(updated);
              await loadList(search);
            } catch (e) {
              setError(e.message);
              throw e;
            }
          }}
        />
      )}
      <RelanceDeadlineAlerts
        employees={employees}
        onSelectEmployee={(id) => {
          const emp = employees.find((e) => e.id === id);
          if (emp) handleSelect(emp);
          else loadSelected(id);
        }}
      />
    </div>
  );
}
