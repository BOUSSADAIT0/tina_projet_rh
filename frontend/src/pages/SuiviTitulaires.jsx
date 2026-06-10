import { useCallback, useEffect, useState } from 'react';
import DashboardWidgets from '../components/titulaires/DashboardWidgets';
import TitulaireList from '../components/titulaires/TitulaireList';
import TitulaireProfile from '../components/titulaires/TitulaireProfile';
import TitreSejourCard from '../components/titulaires/TitreSejourCard';
import DocumentsGrid from '../components/titulaires/DocumentsGrid';
import AlertSummary from '../components/titulaires/AlertSummary';
import TitulaireForm from '../components/titulaires/TitulaireForm';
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
} from '../api';

const QUICK_FILTERS = [
  { key: '', label: 'Tous' },
  { key: 'titre_expire', label: 'Titre expiré' },
  { key: 'titre_bientot', label: 'Expire bientôt' },
  { key: 'docs_manquants', label: 'Docs manquants' },
];

export default function SuiviTitulaires() {
  const [titulaires, setTitulaires] = useState([]);
  const [stats, setStats] = useState(null);
  const [search, setSearch] = useState('');
  const [filtre, setFiltre] = useState('');
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editTarget, setEditTarget] = useState(null);
  const [error, setError] = useState('');
  const [hint, setHint] = useState('');
  const [extractions, setExtractions] = useState({});
  const [analyzingKey, setAnalyzingKey] = useState(null);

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
    Promise.all([loadList(), loadStats()])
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
    const updated = await updateTitulaire(editTarget.id, data);
    if (selected?.id === editTarget.id) setSelected(updated);
    await refreshAll();
    setEditTarget(null);
    setHint('Profil mis à jour ✅');
  }

  async function handlePhotoUpload(file) {
    if (!selected) return;
    const updated = await uploadTitulairePhoto(selected.id, file);
    setSelected(updated);
    setHint('Photo mise à jour ✅');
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

  if (loading) {
    return <div className="p-8 text-center font-bold text-slate-500">Chargement…</div>;
  }

  return (
    <div className="h-[calc(100vh-88px)] flex flex-col lg:flex-row gap-3 p-3 overflow-hidden">
      <aside className="lg:w-[360px] flex flex-col gap-3 min-h-0 shrink-0">
        <p className="text-sm font-black text-slate-900">Titulaires</p>
        <input
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          placeholder="Rechercher (nom, prénom, nationalité)…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="flex flex-wrap gap-1">
          {QUICK_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => handleFiltreChange(f.key)}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                filtre === f.key
                  ? 'bg-emerald-500 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <TitulaireList
          titulaires={titulaires}
          selectedId={selected?.id}
          onSelect={handleSelect}
        />
      </aside>

      <section className="flex-1 overflow-y-auto space-y-3 min-h-0 pr-1">
        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-2 text-sm font-bold">
            {error}
          </div>
        )}
        {hint && (
          <div className="rounded-xl bg-green-50 border border-green-200 text-green-700 px-4 py-2 text-sm font-bold">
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
          onEdit={setEditTarget}
          onPhotoUpload={handlePhotoUpload}
        />

        {selected?.titulaire && (
          <>
            <AlertSummary alertes={selected.titulaire._alertes} />
            <TitreSejourCard
              titreSejour={selected.titulaire.titreSejour}
              titreStatus={selected.titulaire._titreStatus}
            />
            <DocumentsGrid
              employee={selected}
              onUpload={handleDocUpload}
              onDateChange={handleDateChange}
              onDelivranceChange={handleDelivranceChange}
              onAnalyze={handleAnalyze}
              onAddCustom={handleAddCustom}
              onRemoveCustom={handleRemoveCustom}
              analyzingKey={analyzingKey}
              extractions={extractions}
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
