import { useCallback, useEffect, useState } from 'react';
import PageHeader from '../components/ui/PageHeader';
import TitulaireProfile from '../components/titulaires/TitulaireProfile';
import PieceIdentiteCard from '../components/titulaires/PieceIdentiteCard';
import DocumentsGrid from '../components/titulaires/DocumentsGrid';
import AlertSummary from '../components/titulaires/AlertSummary';
import DossierRhPanel from '../components/dossier/DossierRhPanel';
import SelfServiceProfileModal from '../components/titulaires/SelfServiceProfileModal';
import ChangePasswordModal from '../components/auth/ChangePasswordModal';
import {
  fetchMe,
  updateMyProfile,
  uploadMyDocument,
  analyzeMyDocument,
  updateMyDocument,
  moveMyDocumentFile,
  uploadMyPhoto,
  changeMyPassword,
} from '../api';
import { useAuth } from '../context/AuthContext';

function formatExtractionHint(extraction, applied) {
  if (!extraction?.dateDelivrance && !extraction?.dateExpiration) {
    return extraction?.message || 'Document déposé — dates non détectées';
  }
  const parts = [];
  if (applied?.dateDelivrance) parts.push(`délivrance ${applied.dateDelivrance}`);
  if (applied?.dateExpiration) parts.push(`expiration ${applied.dateExpiration}`);
  return parts.length
    ? `Lecture intelligente — ${parts.join(', ')}`
    : 'Document déposé';
}

export default function MonDossier() {
  const { mustChangePassword, refreshUser, clearMustChangePassword } = useAuth();
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [hint, setHint] = useState('');
  const [analyzingKey, setAnalyzingKey] = useState(null);
  const [extractions, setExtractions] = useState({});
  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchMe();
      setEmployee({ ...data, parcours: 'titulaire' });
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (mustChangePassword) setShowPasswordModal(true);
  }, [mustChangePassword]);

  async function handleProfileSave(payload) {
    const updated = await updateMyProfile(payload);
    setEmployee({ ...updated, parcours: 'titulaire' });
    await refreshUser();
    setHint('Coordonnées mises à jour');
  }

  async function handlePhotoUpload(file) {
    const updated = await uploadMyPhoto(file);
    setEmployee({ ...updated, parcours: 'titulaire' });
    setHint('Photo mise à jour');
  }

  async function handleDocUpload(key, files) {
    const result = await uploadMyDocument(key, files);
    setEmployee({ ...result.employee, parcours: 'titulaire' });
    if (result.extraction) {
      setExtractions((prev) => ({ ...prev, [key]: result.extraction }));
    }
    setHint(formatExtractionHint(result.extraction, result.applied));
  }

  async function handleAnalyze(key) {
    setAnalyzingKey(key);
    setError('');
    try {
      const result = await analyzeMyDocument(key);
      setEmployee({ ...result.employee, parcours: 'titulaire' });
      if (result.extraction) {
        setExtractions((prev) => ({ ...prev, [key]: result.extraction }));
      }
      setHint(formatExtractionHint(result.extraction, result.applied));
    } catch (e) {
      setError(e.message);
    } finally {
      setAnalyzingKey(null);
    }
  }

  async function handleDateChange(key, dateExpiration) {
    const updated = await updateMyDocument(key, { dateExpiration });
    setEmployee({ ...updated, parcours: 'titulaire' });
  }

  async function handleDelivranceChange(key, dateDelivrance) {
    const updated = await updateMyDocument(key, { dateDelivrance });
    setEmployee({ ...updated, parcours: 'titulaire' });
  }

  async function handleMoveDocFile(fromDocKey, filename, toDocKey) {
    const targetLabel = employee.titulaire?.documents?.find((d) => d.key === toDocKey)?.label || toDocKey;
    if (!window.confirm(`Déplacer « ${filename} » vers ${targetLabel} ?`)) return;
    setError('');
    try {
      const updated = await moveMyDocumentFile({ fromDocKey, toDocKey, filename });
      setEmployee({ ...updated, parcours: 'titulaire' });
      setHint('Fichier déplacé');
    } catch (e) {
      setError(e.message);
      throw e;
    }
  }

  async function handlePasswordChange({ currentPassword, newPassword }) {
    await changeMyPassword({ currentPassword, newPassword });
    clearMustChangePassword();
    setShowPasswordModal(false);
    setHint('Mot de passe mis à jour');
  }

  if (loading) {
    return <div className="p-8 text-center text-sm font-semibold text-earth-600">Chargement…</div>;
  }

  if (!employee?.titulaire) {
    return (
      <div className="p-8 text-center text-sm text-red-600">
        {error || 'Dossier introuvable'}
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-4 md:p-6 space-y-4">
      <PageHeader
        title="Mon dossier"
        subtitle="Consultez et complétez vos documents administratifs"
      />

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-2 text-sm">{error}</div>
      )}
      {hint && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-2 text-sm">{hint}</div>
      )}

      <TitulaireProfile
        employee={employee}
        onEdit={() => setShowProfileEdit(true)}
        onPhotoUpload={handlePhotoUpload}
        readOnly={false}
        selfService
      />

      <AlertSummary alertes={employee.titulaire._alertes} />
      <PieceIdentiteCard
        pieceIdentite={employee.titulaire.pieceIdentite || employee.titulaire.titreSejour}
        identityStatus={employee.titulaire._identityStatus || employee.titulaire._titreStatus}
        typePieceIdentite={employee.titulaire.typePieceIdentite || 'TITRE_SEJOUR'}
      />
      <DocumentsGrid
        employee={employee}
        onUpload={handleDocUpload}
        onDateChange={handleDateChange}
        onDelivranceChange={handleDelivranceChange}
        onAnalyze={handleAnalyze}
        onMoveFile={handleMoveDocFile}
        readOnly={false}
        analyzingKey={analyzingKey}
        extractions={extractions}
      />
      <DossierRhPanel
        employeeId={employee.id}
        readOnly={false}
        canDelete={false}
        canEditStatus={false}
      />

      <SelfServiceProfileModal
        employee={employee}
        open={showProfileEdit}
        onClose={() => setShowProfileEdit(false)}
        onSave={handleProfileSave}
      />

      <ChangePasswordModal
        open={showPasswordModal}
        required={mustChangePassword}
        onClose={mustChangePassword ? undefined : () => setShowPasswordModal(false)}
        onSubmit={handlePasswordChange}
      />
    </div>
  );
}
