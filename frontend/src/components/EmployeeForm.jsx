import { useEffect, useState } from 'react';
import { NATIONALITES } from '../constants/etapes';
import { fetchDepartments } from '../api';
import { validateEmployeeProfile } from '../utils/employeeValidation';
import Card from './ui/Card';
import Input from './ui/Input';
import Button from './ui/Button';

const DOSSIER_STATUS = [
  { value: 'EN_COURS', label: 'En cours' },
  { value: 'COMPLET', label: 'Complet' },
  { value: 'SORTI', label: 'Sorti' },
];

export default function EmployeeForm({ onAdd, disabled }) {
  const [showForm, setShowForm] = useState(false);
  const [prenom, setPrenom] = useState('');
  const [nom, setNom] = useState('');
  const [poste, setPoste] = useState('');
  const [nationalite, setNationalite] = useState('');
  const [email, setEmail] = useState('');
  const [telephone, setTelephone] = useState('');
  const [dateNaissance, setDateNaissance] = useState('');
  const [departmentId, setDepartmentId] = useState('DEPT_BTP');
  const [hireDate, setHireDate] = useState('');
  const [dossierStatus, setDossierStatus] = useState('EN_COURS');
  const [departments, setDepartments] = useState([]);
  const [natSuggestions, setNatSuggestions] = useState(NATIONALITES);
  const [showNat, setShowNat] = useState(false);
  const [formErrors, setFormErrors] = useState([]);

  useEffect(() => {
    fetchDepartments().then(setDepartments).catch(() => {});
  }, []);

  function resetFields() {
    setPrenom('');
    setNom('');
    setPoste('');
    setNationalite('');
    setEmail('');
    setTelephone('');
    setDateNaissance('');
    setHireDate('');
    setDepartmentId('DEPT_BTP');
    setDossierStatus('EN_COURS');
    setShowNat(false);
    setFormErrors([]);
  }

  function handleCancel() {
    resetFields();
    setShowForm(false);
  }

  function filterNat(value) {
    const s = value.trim().toLowerCase();
    if (!s) {
      setNatSuggestions(NATIONALITES);
      return;
    }
    setNatSuggestions(NATIONALITES.filter((n) => n.toLowerCase().startsWith(s)));
    setShowNat(true);
  }

  function buildPayload() {
    return {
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
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const payload = buildPayload();
    const validation = validateEmployeeProfile(payload);
    if (!validation.ok) {
      setFormErrors(validation.errors);
      return;
    }
    setFormErrors([]);
    try {
      await onAdd(payload);
      resetFields();
      setShowForm(false);
    } catch (err) {
      setFormErrors([err.message || 'Erreur lors de la création']);
    }
  }

  if (!showForm) {
    if (disabled) return null;
    return (
      <Button type="button" className="w-full" onClick={() => setShowForm(true)}>
        Ajouter
      </Button>
    );
  }

  return (
    <Card>
      <p className="text-sm font-bold text-earth-800 mb-3">Nouveau profil</p>
      {formErrors.length > 0 && (
        <ul className="mb-3 text-xs text-red-700 space-y-1 list-disc pl-4">
          {formErrors.map((msg) => (
            <li key={msg}>{msg}</li>
          ))}
        </ul>
      )}
      <form onSubmit={handleSubmit} className="space-y-2">
        <Input
          placeholder="Prénom *"
          value={prenom}
          onChange={(e) => setPrenom(e.target.value)}
          disabled={disabled}
          required
        />
        <Input
          placeholder="Nom *"
          value={nom}
          onChange={(e) => setNom(e.target.value)}
          disabled={disabled}
          required
        />
        <Input
          placeholder="Poste *"
          value={poste}
          onChange={(e) => setPoste(e.target.value)}
          disabled={disabled}
          required
        />
        <select
          value={departmentId}
          onChange={(e) => setDepartmentId(e.target.value)}
          className="w-full rounded-xl border border-warm-200 px-3 py-2 text-sm"
          disabled={disabled}
          required
        >
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
        <div className="relative">
          <Input
            placeholder="Nationalité *"
            value={nationalite}
            onChange={(e) => {
              setNationalite(e.target.value);
              filterNat(e.target.value);
            }}
            onFocus={() => setShowNat(true)}
            onBlur={() => setTimeout(() => setShowNat(false), 150)}
            disabled={disabled}
            required
          />
          {showNat && natSuggestions.length > 0 && (
            <ul className="absolute z-10 w-full mt-1 bg-white border border-warm-200 rounded-xl shadow-card max-h-32 overflow-y-auto">
              {natSuggestions.map((n) => (
                <li key={n}>
                  <button
                    type="button"
                    className="w-full text-left px-3 py-1.5 text-sm hover:bg-warm-50"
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
        <Input
          type="email"
          placeholder="E-mail *"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={disabled}
          required
        />
        <Input
          type="tel"
          placeholder="Téléphone"
          value={telephone}
          onChange={(e) => setTelephone(e.target.value)}
          disabled={disabled}
        />
        <Input
          type="date"
          label="Naissance *"
          value={dateNaissance}
          onChange={(e) => setDateNaissance(e.target.value)}
          disabled={disabled}
          required
        />
        <Input
          type="date"
          label="Embauche *"
          value={hireDate}
          onChange={(e) => setHireDate(e.target.value)}
          disabled={disabled}
          required
        />
        <select
          value={dossierStatus}
          onChange={(e) => setDossierStatus(e.target.value)}
          className="w-full rounded-xl border border-warm-200 px-3 py-2 text-sm"
          disabled={disabled}
          required
        >
          {DOSSIER_STATUS.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
        <div className="flex gap-2 pt-1">
          <Button type="button" variant="secondary" className="flex-1" onClick={handleCancel} disabled={disabled}>
            Annuler
          </Button>
          <Button type="submit" disabled={disabled} className="flex-1">
            Enregistrer
          </Button>
        </div>
      </form>
    </Card>
  );
}
