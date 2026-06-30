import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import EmployeeProfile from '../components/EmployeeProfile';
import Stepper from '../components/Stepper';
import StepLinkPanel from '../components/StepLinkPanel';
import StepComment from '../components/StepComment';
import DocumentsPanel from '../components/DocumentsPanel';
import RelanceDeadlineAlerts from '../components/RelanceDeadlineAlerts';
import TitulaireProfile from '../components/titulaires/TitulaireProfile';
import PieceIdentiteCard from '../components/titulaires/PieceIdentiteCard';
import DocumentsGrid from '../components/titulaires/DocumentsGrid';
import AlertSummary from '../components/titulaires/AlertSummary';
import DossierRhPanel from '../components/dossier/DossierRhPanel';
import {
  fetchEmployee,
  fetchTitulaire,
  fetchDocuments,
  setEtapeCourante,
  updateEtape,
  downloadRelance,
  uploadDocuments,
  deleteEmployee,
  uploadTitulaireDocument,
  analyzeTitulaireDocument,
  updateTitulaireDocument,
  addCustomDocument,
  removeCustomDocument,
  deleteTitulaireDocumentFile,
  moveTitulaireDocumentFile,
} from '../api';
import { useAuth } from '../context/AuthContext';

export default function FichePersonnel() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isReadOnly, isAdmin } = useAuth();
  const [employee, setEmployee] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [hint, setHint] = useState('');
  const [analyzingKey, setAnalyzingKey] = useState(null);
  const [extractions, setExtractions] = useState({});

  const isTitulaire = employee?.parcours === 'titulaire';

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const base = await fetchEmployee(id);
      if (!base) {
        setError('Employé introuvable');
        setEmployee(null);
        return;
      }
      if (base.parcours === 'titulaire') {
        const full = await fetchTitulaire(id);
        setEmployee({ ...full, parcours: 'titulaire' });
      } else {
        setEmployee(base);
      }
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  const loadDocs = useCallback(async (empId, etape) => {
    if (!empId || !etape) {
      setDocuments([]);
      return;
    }
    const docs = await fetchDocuments(empId, etape);
    setDocuments(docs);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (employee?.etapeCourante && !isTitulaire) {
      loadDocs(employee.id, employee.etapeCourante).catch((e) => setError(e.message));
    } else if (!isTitulaire) {
      setDocuments([]);
    }
  }, [employee?.id, employee?.etapeCourante, isTitulaire, loadDocs]);

  async function handleStepClick(key, locked) {
    if (!employee) return;
    if (locked) {
      setHint('Étape bloquée — validez l\'étape précédente');
      return;
    }
    const updated = await setEtapeCourante(employee.id, key);
    setEmployee(updated);
    setHint('');
  }

  async function handleSaveLien(lien) {
    if (!employee) return;
    const updated = await updateEtape(employee.id, employee.etapeCourante, { lien });
    setEmployee(updated);
  }

  async function handleToggleDone(done) {
    if (!employee) return;
    const updated = await updateEtape(employee.id, employee.etapeCourante, { done });
    setEmployee(updated);
    if (done && updated.parcours === 'titulaire') {
      await load();
    }
  }

  async function handleSaveComment(text) {
    if (!employee) return;
    const updated = await updateEtape(employee.id, employee.etapeCourante, { commentaire: text });
    setEmployee(updated);
  }

  async function handleRelance() {
    if (!employee) return;
    await downloadRelance(employee.id, employee.etapeCourante);
    const updated = await fetchEmployee(employee.id);
    setEmployee(updated);
    setHint('Mail téléchargé');
  }

  async function handleUpload(files) {
    if (!employee?.etapeCourante) return;
    const etape = employee.etapeCourante;
    await uploadDocuments(employee.id, etape, files);
    await loadDocs(employee.id, etape);
    setHint(`${files.length} fichier(s) ajouté(s)`);
  }

  async function handleDelete() {
    if (!employee) return;
    const label = isTitulaire ? 'titulaire' : 'démarche';
    if (!window.confirm(`Supprimer ${label === 'titulaire' ? 'le titulaire' : 'la démarche'} ${employee.prenom} ${employee.nom} ? Cette action est irréversible.`)) return;
    setError('');
    try {
      await deleteEmployee(employee.id);
      navigate(isTitulaire ? '/titulaires' : '/demarches');
    } catch (e) {
      setError(e.message);
    }
  }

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

  async function handleDocUpload(key, files) {
    if (!employee) return;
    const result = await uploadTitulaireDocument(employee.id, key, files);
    setEmployee({ ...result.employee, parcours: 'titulaire' });
    if (result.extraction) {
      setExtractions((prev) => ({ ...prev, [key]: result.extraction }));
    }
    setHint(formatExtractionHint(result.extraction, result.applied));
  }

  async function handleAnalyze(key) {
    if (!employee) return;
    setAnalyzingKey(key);
    setError('');
    try {
      const result = await analyzeTitulaireDocument(employee.id, key);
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

  async function handleTitulaireDateChange(key, dateExpiration) {
    if (!employee) return;
    const updated = await updateTitulaireDocument(employee.id, key, { dateExpiration });
    setEmployee({ ...updated, parcours: 'titulaire' });
  }

  async function handleTitulaireDelivranceChange(key, dateDelivrance) {
    if (!employee) return;
    const updated = await updateTitulaireDocument(employee.id, key, { dateDelivrance });
    setEmployee({ ...updated, parcours: 'titulaire' });
  }

  async function handleAddCustom(label) {
    if (!employee) return;
    const updated = await addCustomDocument(employee.id, label);
    setEmployee({ ...updated, parcours: 'titulaire' });
    setHint('Document ajouté');
  }

  async function handleRemoveCustom(key) {
    if (!employee || !window.confirm('Supprimer ce document ?')) return;
    const updated = await removeCustomDocument(employee.id, key);
    setEmployee({ ...updated, parcours: 'titulaire' });
  }

  async function handleDeleteDocFile(key, filename) {
    if (!employee || !window.confirm(`Supprimer ${filename} ?`)) return;
    const updated = await deleteTitulaireDocumentFile(employee.id, key, filename);
    setEmployee({ ...updated, parcours: 'titulaire' });
  }

  async function handleMoveDocFile(fromDocKey, filename, toDocKey) {
    if (!employee) return;
    const targetLabel = employee.titulaire?.documents?.find((d) => d.key === toDocKey)?.label || toDocKey;
    if (!window.confirm(`Déplacer « ${filename} » vers ${targetLabel} ?`)) return;
    setError('');
    try {
      const updated = await moveTitulaireDocumentFile(employee.id, { fromDocKey, toDocKey, filename });
      setEmployee({ ...updated, parcours: 'titulaire' });
      setHint('Fichier déplacé');
    } catch (e) {
      setError(e.message);
      throw e;
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-sm font-semibold text-earth-600">Chargement…</div>;
  }

  if (!employee) {
    return (
      <div className="p-8 space-y-4">
        <p className="text-red-600">{error || 'Employé introuvable'}</p>
        <Button type="button" variant="secondary" onClick={() => navigate(-1)}>
          Retour
        </Button>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-4 md:p-6 space-y-4">
      <div className="flex flex-wrap items-start gap-3">
        <Button type="button" variant="secondary" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-4 h-4" />
          Retour
        </Button>
        <div className="flex-1 min-w-0">
          <PageHeader
            title={`${employee.prenom} ${employee.nom}`}
            subtitle="Fiche personnelle — informations et documents"
          />
        </div>
        <Badge className={isTitulaire ? 'bg-brand-50 text-brand-800' : 'bg-amber-50 text-amber-800'}>
          {isTitulaire ? 'Titulaire' : 'Démarche'}
        </Badge>
        <Link
          to={isTitulaire ? '/titulaires' : '/demarches'}
          className="text-sm text-brand-600 hover:underline"
        >
          {isTitulaire ? 'Liste titulaires' : 'Liste démarches'}
        </Link>
        {isAdmin && !isReadOnly && (
          <Button type="button" variant="danger" size="sm" onClick={handleDelete}>
            Supprimer
          </Button>
        )}
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-2 text-sm">{error}</div>
      )}
      {hint && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-2 text-sm">{hint}</div>
      )}

      <Card padding>
        {isTitulaire ? (
          <TitulaireProfile employee={employee} readOnly={isReadOnly} />
        ) : (
          <EmployeeProfile employee={employee} readOnly={isReadOnly} />
        )}
      </Card>

      {!isTitulaire && (
        <>
          <Stepper employee={employee} onStepClick={handleStepClick} hint={hint} />
          <StepLinkPanel
            employee={employee}
            onSaveLien={isReadOnly ? null : handleSaveLien}
            onHint={setHint}
          />
          <StepComment
            employee={employee}
            onToggleDone={isReadOnly ? null : handleToggleDone}
            onSaveComment={isReadOnly ? null : handleSaveComment}
            onRelance={isReadOnly ? null : handleRelance}
            hint={hint}
            setHint={setHint}
          />
          <DocumentsPanel
            employee={employee}
            documents={documents}
            onUpload={isReadOnly ? null : handleUpload}
            readOnly={isReadOnly}
            hint={hint}
          />
        </>
      )}

      {isTitulaire && employee.titulaire && (
        <>
          <AlertSummary alertes={employee.titulaire._alertes} />
          <PieceIdentiteCard
            pieceIdentite={employee.titulaire.pieceIdentite || employee.titulaire.titreSejour}
            identityStatus={employee.titulaire._identityStatus || employee.titulaire._titreStatus}
            typePieceIdentite={employee.titulaire.typePieceIdentite || 'TITRE_SEJOUR'}
          />
          <DocumentsGrid
            employee={employee}
            onUpload={isReadOnly ? null : handleDocUpload}
            onDateChange={handleTitulaireDateChange}
            onDelivranceChange={handleTitulaireDelivranceChange}
            onAnalyze={isReadOnly ? null : handleAnalyze}
            onAddCustom={isReadOnly ? null : handleAddCustom}
            onRemoveCustom={isReadOnly ? null : handleRemoveCustom}
            onDeleteFile={isAdmin && !isReadOnly ? handleDeleteDocFile : null}
            onMoveFile={isReadOnly ? null : handleMoveDocFile}
            readOnly={isReadOnly}
            analyzingKey={analyzingKey}
            extractions={extractions}
          />
        </>
      )}

      <DossierRhPanel employeeId={employee.id} readOnly={isReadOnly} canDelete={isAdmin} />

      {!isTitulaire && (
        <RelanceDeadlineAlerts employees={[employee]} />
      )}
    </div>
  );
}
