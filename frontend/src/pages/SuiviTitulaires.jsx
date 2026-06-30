import { useCallback, useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import clsx from 'clsx';
import DashboardWidgets from '../components/titulaires/DashboardWidgets';
import TitulaireList from '../components/titulaires/TitulaireList';
import TitulaireProfile from '../components/titulaires/TitulaireProfile';
import PieceIdentiteCard from '../components/titulaires/PieceIdentiteCard';
import DocumentsGrid from '../components/titulaires/DocumentsGrid';
import AlertSummary from '../components/titulaires/AlertSummary';
import TitulaireForm from '../components/titulaires/TitulaireForm';
import DossierRhPanel from '../components/dossier/DossierRhPanel';
import PortalAccountCard from '../components/titulaires/PortalAccountCard';
import PageHeader from '../components/ui/PageHeader';
import Input from '../components/ui/Input';
import {
  fetchTitulaires,
  fetchTitulaire,
  fetchTitulaireStats,
  updateTitulaire,
  updateTitulaireDocument,
  uploadTitulaireDocument,
  analyzeTitulaireDocument,
  uploadTitulairePhoto,
  addCustomDocument,
  removeCustomDocument,
  deleteTitulaireDocumentFile,
  deleteTitulaire,
  moveTitulaireDocumentFile,
} from '../api';
import { useAuth } from '../context/AuthContext';

const QUICK_FILTERS = [
  { key: '', label: 'Tous' },
  { key: 'titre_expire', label: 'Pièce expirée' },
  { key: 'titre_bientot', label: 'Expire bientôt' },
  { key: 'docs_manquants', label: 'Docs manquants' },
];

export default function SuiviTitulaires() {
  const [searchParams] = useSearchParams();
  const initialFiltre = searchParams.get('filtre') || '';

  const [titulaires, setTitulaires] = useState([]);
  const [stats, setStats] = useState(null);
  const [search, setSearch] = useState('');
  const [filtre, setFiltre] = useState(initialFiltre);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editTarget, setEditTarget] = useState(null);
  const [error, setError] = useState('');
  const [hint, setHint] = useState('');
  const [extractions, setExtractions] = useState({});
  const [analyzingKey, setAnalyzingKey] = useState(null);
  const { isReadOnly, isAdmin } = useAuth();

  const loadStats = useCallback(async () => {
    const s = await fetchTitulaireStats();
    setStats(s);
  }, []);

  const loadList = useCallback(async (q = search, f = filtre) => {
    const list = await fetchTitulaires(q, f);
    setTitulaires(list);
    return list;
  }, [search, filtre]);

  const loadSelected = useCallback(async (id) => {
    if (!id) {
      setSelected(null);
      return;
    }
    const emp = await fetchTitulaire(id);
    setSelected(emp);
  }, []);

  useEffect(() => {
    Promise.all([loadList('', initialFiltre), loadStats()])
      .then(([list]) => {
        if (list.length > 0) loadSelected(list[0].id);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      loadList(search, filtre)
        .then((list) => {
          if (selected && !list.find((e) => e.id === selected.id)) {
            loadSelected(list[0]?.id);
          }
        })
        .catch((e) => setError(e.message));
    }, 200);
    return () => clearTimeout(t);
  }, [search, filtre, loadList]);

  useEffect(() => {
    loadStats().catch(() => {});
  }, [selected?.id, loadStats]);

  async function handleSelect(emp) {
    setHint('');
    setError('');
    setExtractions({});
    await loadSelected(emp.id);
  }

  async function handleFiltreChange(f) {
    setFiltre(f);
    const list = await loadList(search, f);
    if (list.length > 0) await loadSelected(list[0].id);
    else setSelected(null);
  }

  async function handleDelete(emp) {
    if (!window.confirm(`Supprimer le titulaire ${emp.prenom} ${emp.nom} ? Tous ses documents seront supprimés.`)) return;
    setError('');
    try {
      await deleteTitulaire(emp.id);
      const list = await loadList(search, filtre);
      await loadStats();
      if (selected?.id === emp.id) {
        await loadSelected(list[0]?.id);
      }
      setHint('Titulaire supprimé');
    } catch (e) {
      setError(e.message);
    }
  }

  async function refreshAll() {
    const list = await loadList(search, filtre);
    await loadStats();
    if (selected) {
      await loadSelected(selected.id);
    } else if (list.length > 0) {
      await loadSelected(list[0].id);
    }
  }

  async function handleSave(data) {
    try {
      const updated = await updateTitulaire(editTarget.id, data);
      if (selected?.id === editTarget.id) setSelected(updated);
      await refreshAll();
      setEditTarget(null);
      setHint('Profil mis à jour ✅');
    } catch (e) {
      setError(e.message);
      throw e;
    }
  }

  async function handlePhotoUpload(file) {
    if (!selected) return;
    try {
      const updated = await uploadTitulairePhoto(selected.id, file);
      setSelected(updated);
      setHint('Photo mise à jour ✅');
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
      ? `Lecture intelligente ✅ — ${parts.join(', ')}`
      : 'Document déposé ✅';
  }

  async function handleDocUpload(key, files) {
    if (!selected) return;
    const result = await uploadTitulaireDocument(selected.id, key, files);
    setSelected(result.employee);
    if (result.extraction) {
      setExtractions((prev) => ({ ...prev, [key]: result.extraction }));
    }
    await loadStats();
    setHint(formatExtractionHint(result.extraction, result.applied));
  }

  async function handleAnalyze(key) {
    if (!selected) return;
    setAnalyzingKey(key);
    setError('');
    try {
      const result = await analyzeTitulaireDocument(selected.id, key);
      setSelected(result.employee);
      if (result.extraction) {
        setExtractions((prev) => ({ ...prev, [key]: result.extraction }));
      }
      await loadStats();
      setHint(formatExtractionHint(result.extraction, result.applied));
    } catch (e) {
      setError(e.message);
    } finally {
      setAnalyzingKey(null);
    }
  }

  async function handleDateChange(key, dateExpiration) {
    if (!selected) return;
    const updated = await updateTitulaireDocument(selected.id, key, { dateExpiration });
    setSelected(updated);
    await loadStats();
  }

  async function handleDelivranceChange(key, dateDelivrance) {
    if (!selected) return;
    const updated = await updateTitulaireDocument(selected.id, key, { dateDelivrance });
    setSelected(updated);
  }

  async function handleAddCustom(label) {
    if (!selected) return;
    const updated = await addCustomDocument(selected.id, label);
    setSelected(updated);
    await loadStats();
    setHint('Document ajouté ✅');
  }

  async function handleRemoveCustom(key) {
    if (!selected || !window.confirm('Supprimer ce document ?')) return;
    const updated = await removeCustomDocument(selected.id, key);
    setSelected(updated);
    await loadStats();
  }

  async function handleDeleteDocFile(key, filename) {
    if (!selected || !window.confirm(`Supprimer ${filename} ?`)) return;
    const updated = await deleteTitulaireDocumentFile(selected.id, key, filename);
    setSelected(updated);
    await loadStats();
  }

  async function handleMoveDocFile(fromDocKey, filename, toDocKey) {
    if (!selected) return;
    const targetLabel = selected.titulaire?.documents?.find((d) => d.key === toDocKey)?.label || toDocKey;
    if (!window.confirm(`Déplacer « ${filename} » vers ${targetLabel} ?`)) return;
    setError('');
    try {
      const updated = await moveTitulaireDocumentFile(selected.id, { fromDocKey, toDocKey, filename });
      setSelected(updated);
      await loadStats();
      setHint('Fichier déplacé');
    } catch (e) {
      setError(e.message);
      throw e;
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-sm font-semibold text-earth-600">Chargement…</div>;
  }

  return (
    <div className="h-full flex flex-col lg:flex-row gap-3 p-3 md:p-4 overflow-hidden">
      <aside className="lg:w-[360px] flex flex-col gap-3 min-h-0 shrink-0">
        <PageHeader title="Titulaires" subtitle="Suivi après obtention du titre" className="!mb-2" />
        <Input
          placeholder="Rechercher (nom, prénom, nationalité)…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="flex flex-wrap gap-1.5">
          {QUICK_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => handleFiltreChange(f.key)}
              className={clsx(
                'rounded-full px-3 py-1.5 text-xs font-semibold transition min-h-[36px] focus-ring',
                filtre === f.key
                  ? 'bg-brand-600 text-white'
                  : 'bg-white border border-warm-200 text-earth-700 hover:bg-warm-50',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <TitulaireList
          titulaires={titulaires}
          selectedId={selected?.id}
          onSelect={handleSelect}
          onEdit={isReadOnly ? null : setEditTarget}
          onDelete={isAdmin ? handleDelete : null}
        />
      </aside>

      <section className="flex-1 overflow-y-auto space-y-3 min-h-0 pr-1">
        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-2 text-sm">
            {error}
          </div>
        )}
        {hint && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-2 text-sm font-medium">
            {hint}
          </div>
        )}

        <DashboardWidgets
          stats={stats}
          activeFiltre={filtre}
          onFiltreChange={handleFiltreChange}
        />

        <TitulaireProfile
          employee={selected}
          onEdit={isReadOnly ? null : setEditTarget}
          onPhotoUpload={isReadOnly ? null : handlePhotoUpload}
          onDelete={isAdmin ? handleDelete : null}
          readOnly={isReadOnly}
        />

        {selected && (
          <PortalAccountCard employeeId={selected.id} readOnly={isReadOnly} />
        )}

        {selected && (
          <Link
            to={`/personnel/${selected.id}`}
            className="inline-flex items-center gap-1 text-sm text-brand-600 hover:underline"
          >
            <ExternalLink className="w-4 h-4" />
            Fiche complète
          </Link>
        )}

        {selected?.titulaire && (
          <>
            <AlertSummary alertes={selected.titulaire._alertes} />
            <PieceIdentiteCard
              pieceIdentite={selected.titulaire.pieceIdentite || selected.titulaire.titreSejour}
              identityStatus={selected.titulaire._identityStatus || selected.titulaire._titreStatus}
              typePieceIdentite={selected.titulaire.typePieceIdentite || 'TITRE_SEJOUR'}
            />
            <DocumentsGrid
              employee={selected}
              onUpload={handleDocUpload}
              onDateChange={handleDateChange}
              onDelivranceChange={handleDelivranceChange}
              onAnalyze={handleAnalyze}
              onAddCustom={handleAddCustom}
              onRemoveCustom={handleRemoveCustom}
              onDeleteFile={isAdmin ? handleDeleteDocFile : null}
              onMoveFile={isReadOnly ? null : handleMoveDocFile}
              readOnly={isReadOnly}
              analyzingKey={analyzingKey}
              extractions={extractions}
            />
            <DossierRhPanel
              employeeId={selected.id}
              readOnly={isReadOnly}
              canDelete={isAdmin}
            />
          </>
        )}
      </section>

      {editTarget && (
        <TitulaireForm
          employee={editTarget}
          onClose={() => setEditTarget(null)}
          onSave={handleSave}
        />
      )}
    </div>
  );
}
