import { NATIONALITES } from '../../constants/etapes';
import { TYPES_CONTRAT, IDENTITY_DOC_KEYS, IDENTITY_DOC_LABELS } from '../../constants/documents';
import { fetchDepartments } from '../../api';
import { validateTitulaireProfileUpdate } from '../../utils/employeeValidation';
import { useEffect, useState } from 'react';
import Modal, { ModalFooter } from '../ui/Modal';
import Input, { Select } from '../ui/Input';

export default function TitulaireForm({ employee, onClose, onSave }) {
  const t = employee.titulaire || {};
  const pi = t.pieceIdentite || t.titreSejour || {};
  const [departments, setDepartments] = useState([]);
  const [formErrors, setFormErrors] = useState([]);

  useEffect(() => {
    fetchDepartments().then(setDepartments).catch(() => {});
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {
      prenom: String(fd.get('prenom') || '').trim(),
      nom: String(fd.get('nom') || '').trim(),
      nationalite: String(fd.get('nationalite') || '').trim(),
      email: String(fd.get('email') || '').trim(),
      telephone: String(fd.get('telephone') || '').trim(),
      poste: String(fd.get('poste') || '').trim(),
      departmentId: fd.get('departmentId') || 'DEPT_BTP',
      hireDate: fd.get('hireDate') || '',
      dossierStatus: fd.get('dossierStatus') || 'EN_COURS',
      terminationDate: fd.get('terminationDate') || null,
      dateEmbauche: fd.get('dateEmbauche') || null,
      typeContrat: fd.get('typeContrat') || null,
      permisRequis: fd.get('permisRequis') === 'on',
      typePieceIdentite: fd.get('typePieceIdentite') || 'TITRE_SEJOUR',
      pieceIdentite: {
        numero: fd.get('numero'),
        typeLabel: fd.get('typePieceLabel'),
        dateDelivrance: fd.get('dateDelivrance') || null,
        dateExpiration: fd.get('dateExpiration') || null,
      },
    };

    const validation = validateTitulaireProfileUpdate(payload);
    if (!validation.ok) {
      setFormErrors(validation.errors);
      return;
    }
    setFormErrors([]);
    try {
      await onSave(payload);
    } catch (err) {
      setFormErrors([err.message || 'Erreur lors de la mise à jour']);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Modifier le profil"
      subtitle={`${employee.prenom} ${employee.nom}`}
      footer={<ModalFooter formId="titulaire-form" onCancel={onClose} />}
    >
      <form id="titulaire-form" onSubmit={handleSubmit} className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
        {formErrors.length > 0 && (
          <ul className="text-xs text-red-700 space-y-1 list-disc pl-4">
            {formErrors.map((msg) => (
              <li key={msg}>{msg}</li>
            ))}
          </ul>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Input name="prenom" defaultValue={employee.prenom} placeholder="Prénom *" required />
          <Input name="nom" defaultValue={employee.nom} placeholder="Nom *" required />
        </div>
        <Input name="poste" defaultValue={employee.poste} placeholder="Poste *" required />
        <Select name="departmentId" label="Département *" defaultValue={employee.departmentId || 'DEPT_BTP'} required>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </Select>
        <Input
          name="nationalite"
          defaultValue={employee.nationalite}
          list="nat-list-tit"
          placeholder="Nationalité *"
          required
        />
        <datalist id="nat-list-tit">
          {NATIONALITES.map((n) => <option key={n} value={n} />)}
        </datalist>

        <div className="grid grid-cols-2 gap-2">
          <Input
            name="email"
            type="email"
            defaultValue={employee.email || ''}
            placeholder="E-mail *"
            required
          />
          <Input
            name="telephone"
            type="tel"
            defaultValue={employee.telephone || ''}
            placeholder="Téléphone *"
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Input
            name="hireDate"
            type="date"
            label="Embauche (profil) *"
            defaultValue={employee.hireDate?.slice(0, 10) || ''}
            required
          />
          <Input
            name="terminationDate"
            type="date"
            label="Fin de contrat"
            defaultValue={employee.terminationDate?.slice(0, 10) || ''}
          />
        </div>
        <Select name="dossierStatus" label="Statut dossier" defaultValue={employee.dossierStatus || 'EN_COURS'}>
          <option value="EN_COURS">En cours</option>
          <option value="COMPLET">Complet</option>
          <option value="SORTI">Sorti</option>
        </Select>

        <div className="grid grid-cols-2 gap-2">
          <Input
            name="dateEmbauche"
            type="date"
            label="Date d'embauche (titulaire)"
            defaultValue={t.dateEmbauche?.slice(0, 10) || ''}
          />
          <Select name="typeContrat" label="Type de contrat" defaultValue={t.typeContrat || ''}>
            <option value="">—</option>
            {TYPES_CONTRAT.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </div>

        <label className="flex items-center gap-2 text-sm font-medium text-earth-700">
          <input name="permisRequis" type="checkbox" defaultChecked={t.permisRequis} className="rounded" />
          Permis de conduire requis
        </label>

        <hr className="border-warm-200" />
        <p className="font-bold text-sm text-earth-800">Pièce d&apos;identité</p>
        <Select
          name="typePieceIdentite"
          label="Type de pièce"
          defaultValue={t.typePieceIdentite || 'TITRE_SEJOUR'}
        >
          {IDENTITY_DOC_KEYS.map((key) => (
            <option key={key} value={key}>{IDENTITY_DOC_LABELS[key]}</option>
          ))}
        </Select>
        <Input name="numero" defaultValue={pi.numero} placeholder="Numéro du document" />
        <Input
          name="typePieceLabel"
          defaultValue={pi.typeLabel || pi.type}
          placeholder="Type / mention (optionnel)"
        />
        <div className="grid grid-cols-2 gap-2">
          <Input
            name="dateDelivrance"
            type="date"
            label="Délivrance"
            defaultValue={pi.dateDelivrance?.slice(0, 10) || ''}
          />
          <Input
            name="dateExpiration"
            type="date"
            label="Expiration"
            defaultValue={pi.dateExpiration?.slice(0, 10) || ''}
          />
        </div>
      </form>
    </Modal>
  );
}
