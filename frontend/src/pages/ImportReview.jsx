import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Upload, CheckCircle, XCircle, ExternalLink, Trash2 } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Card, { CardHeader } from '../components/ui/Card';
import Button from '../components/ui/Button';
import ImportProgressBar from '../components/import/ImportProgressBar';
import ImportDebugPanel from '../components/import/ImportDebugPanel';
import {
  fetchEmployees,
  fetchImportJobs,
  fetchImportJob,
  deleteImportJob,
  fetchImportJobStatus,
  fetchImportJobDebug,
  fetchImportSuggestions,
  applyImportReviews,
  uploadImportFolder,
  fetchDossierRhCategories,
} from '../api';

function fieldLabel(path, sourceFile) {
  if (path === 'dossier.fileCategory' && sourceFile) {
    return `Classement · ${sourceFile}`;
  }
  return path.replace(/\./g, ' › ');
}

function categoryLabel(categories, key) {
  if (!key) return '—';
  const cat = categories.find((c) => c.key === key);
  return cat?.label || key;
}

function folderLabelFromFiles(files) {
  if (!files?.length) return '';
  const first = files[0].webkitRelativePath || files[0].name;
  return first.split('/')[0] || first;
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const TERMINAL_STATUSES = ['PENDING_REVIEW', 'FAILED', 'APPLIED'];

function formatEmployeeName(emp) {
  if (!emp) return '';
  return `${emp.prenom || ''} ${emp.nom || ''}`.trim();
}

function parseJobStats(job) {
  if (!job?.stats) return {};
  return typeof job.stats === 'object' ? job.stats : {};
}

function formatJobTitle(job) {
  const emps = job.employees || [];
  if (emps.length === 1) return formatEmployeeName(emps[0]);
  if (emps.length > 1) return emps.map(formatEmployeeName).join(', ');
  const jStats = parseJobStats(job);
  if (jStats.meta?.folderName) return jStats.meta.folderName;
  return `Import #${job.id}`;
}

export default function ImportReview() {
  const folderInputRef = useRef(null);
  const [jobs, setJobs] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [jobDetail, setJobDetail] = useState(null);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(null);
  const [reviewData, setReviewData] = useState(null);
  const [selections, setSelections] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [hint, setHint] = useState('');
  const [importing, setImporting] = useState(false);
  const [uploadEmployeeId, setUploadEmployeeId] = useState('');
  const [selectedFolderFiles, setSelectedFolderFiles] = useState([]);
  const [progress, setProgress] = useState({ percent: 0, phase: null, message: '' });
  const [activeJobStatus, setActiveJobStatus] = useState(null);
  const [debugData, setDebugData] = useState(null);
  const [debugLoading, setDebugLoading] = useState(false);
  const [dossierCategories, setDossierCategories] = useState([]);

  const loadJobs = useCallback(async () => {
    const list = await fetchImportJobs();
    setJobs(list);
    return list;
  }, []);

  const loadDebug = useCallback(async (jobId) => {
    if (!jobId) {
      setDebugData(null);
      return;
    }
    setDebugLoading(true);
    try {
      const report = await fetchImportJobDebug(jobId);
      setDebugData(report);
    } catch (e) {
      setError(e.message);
    } finally {
      setDebugLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.all([loadJobs(), fetchEmployees(), fetchDossierRhCategories()])
      .catch((e) => setError(e.message))
      .then(([, emps, cats]) => {
        if (emps) setEmployees(emps);
        if (cats?.categories) setDossierCategories(cats.categories);
      })
      .finally(() => setLoading(false));
  }, [loadJobs]);

  async function handleDeleteJob(job, e) {
    e.stopPropagation();
    const title = formatJobTitle(job);
    if (!window.confirm(`Supprimer le lot « ${title} » (Import #${job.id}) ? Les suggestions non appliquées seront perdues.`)) return;
    if (job.status === 'RUNNING') {
      setError('Import en cours — attendez la fin du traitement.');
      return;
    }
    setError('');
    try {
      await deleteImportJob(job.id);
      const wasSelected = selectedJobId === job.id;
      const list = await loadJobs();
      if (wasSelected) {
        setSelectedJobId(null);
        setJobDetail(null);
        setReviewData(null);
        setSelections({});
        setDebugData(null);
        if (list.length > 0) {
          await handleSelectJob(list[0].id);
        }
      }
      setHint('Lot supprimé');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSelectJob(id) {
    setSelectedJobId(id);
    setSelectedEmployeeId(null);
    setReviewData(null);
    setSelections({});
    const detail = await fetchImportJob(id);
    setJobDetail(detail);
    await loadDebug(id);
  }

  async function handleSelectEmployee(empId) {
    setSelectedEmployeeId(empId);
    const data = await fetchImportSuggestions(selectedJobId, empId);
    setReviewData(data);
    const init = {};
    for (const s of data.suggestions) {
      init[s.id] = {
        accepted: s.status === 'PENDING',
        finalValue: s.suggested_value || '',
      };
    }
    setSelections(init);
  }

  function toggleSuggestion(id, accepted) {
    setSelections((prev) => ({ ...prev, [id]: { ...prev[id], accepted } }));
  }

  function editValue(id, value) {
    setSelections((prev) => ({ ...prev, [id]: { ...prev[id], finalValue: value } }));
  }

  function acceptAll() {
    if (!reviewData) return;
    const next = { ...selections };
    for (const s of reviewData.suggestions) {
      if (s.status === 'PENDING') {
        next[s.id] = { accepted: true, finalValue: s.suggested_value || '' };
      }
    }
    setSelections(next);
  }

  async function handleApply() {
    if (!selectedJobId || !selectedEmployeeId || !reviewData) return;
    const reviews = reviewData.suggestions
      .filter((s) => s.status === 'PENDING')
      .map((s) => ({
        suggestionId: s.id,
        decision: selections[s.id]?.accepted ? 'ACCEPTED' : 'REJECTED',
        finalValue: selections[s.id]?.finalValue,
      }));

    const result = await applyImportReviews(selectedJobId, selectedEmployeeId, reviews);
    setHint(`${result.applied?.length || 0} champ(s) appliqué(s)`);
    await handleSelectEmployee(selectedEmployeeId);
    await loadJobs();
  }

  function handleFolderChange(e) {
    const files = [...(e.target.files || [])];
    setSelectedFolderFiles(files);
    setError('');
  }

  async function pollJobUntilDone(jobId) {
    let lastStatus = null;
    while (true) {
      const statusPayload = await fetchImportJobStatus(jobId);
      lastStatus = statusPayload;
      setActiveJobStatus(statusPayload);

      const serverPct = statusPayload.progress?.percent ?? 30;
      const mappedPct = Math.max(30, Math.min(100, serverPct));
      setProgress({
        percent: mappedPct,
        phase: statusPayload.progress?.phase || 'ocr',
        message: statusPayload.progress?.message || 'Traitement en cours…',
      });

      if (TERMINAL_STATUSES.includes(statusPayload.status)) {
        break;
      }
      await sleep(800);
    }
    return lastStatus;
  }

  async function handleStartImport() {
    if (!selectedFolderFiles.length) {
      setError('Sélectionnez d\'abord un dossier employé.');
      return;
    }

    setImporting(true);
    setError('');
    setHint('');
    setDebugData(null);
    setProgress({ percent: 0, phase: 'staging', message: 'Envoi des fichiers…' });

    try {
      const { jobId } = await uploadImportFolder({
        files: selectedFolderFiles,
        employeeId: uploadEmployeeId ? Number(uploadEmployeeId) : null,
        onUploadProgress: (pct, message) => {
          setProgress({ percent: pct, phase: 'staging', message: message || 'Envoi des fichiers…' });
        },
      });

      setProgress({ percent: 30, phase: 'scanning', message: `${folderLabel || 'Dossier'} — traitement serveur…` });

      const finalStatus = await pollJobUntilDone(jobId);
      const list = await loadJobs();
      const jobInList = list.find((j) => j.id === jobId);
      await handleSelectJob(jobId);

      if (finalStatus?.status === 'FAILED') {
        setError(finalStatus.progress?.message || 'Import échoué — voir le diagnostic.');
      } else {
        const summary = finalStatus?.statsSummary || {};
        const empName = jobInList?.employees?.length === 1
          ? formatEmployeeName(jobInList.employees[0])
          : folderLabel;
        setHint(
          `${empName || `Import #${jobId}`} terminé — ${summary.filesUploaded || 0} fichier(s) stocké(s), ${summary.suggestions || 0} suggestion(s)`,
        );
        if ((jobInList?.employee_count || 0) === 0) {
          setError('Aucun employé détecté — consultez le diagnostic ci-dessous.');
        }
      }

      setSelectedFolderFiles([]);
      if (folderInputRef.current) folderInputRef.current.value = '';
    } catch (e) {
      setError(e.message);
      setProgress((p) => ({ ...p, phase: 'failed', message: e.message }));
    } finally {
      setImporting(false);
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-sm font-semibold text-earth-600">Chargement…</div>;
  }

  const folderLabel = folderLabelFromFiles(selectedFolderFiles);
  const showProgress = importing || (activeJobStatus?.status === 'RUNNING');
  const jobEmployees = jobDetail?.employees || [];
  const employeeById = Object.fromEntries(jobEmployees.map((e) => [e.id, e]));
  const primaryEmployeeId = jobEmployees[0]?.id || jobDetail?.employeeIds?.[0];
  const fileSuggestions = reviewData?.suggestions?.filter((s) => s.field_path === 'dossier.fileCategory') || [];
  const fieldSuggestions = reviewData?.suggestions?.filter((s) => s.field_path !== 'dossier.fileCategory') || [];

  return (
    <div className="h-full overflow-y-auto p-4 md:p-6 space-y-4">
      <PageHeader
        title="Import intelligent"
        subtitle="OCR + ChatGPT — relecture obligatoire avant application"
      />

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-2 text-sm">{error}</div>
      )}
      {hint && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-2 text-sm">{hint}</div>
      )}

      <Card padding>
        <CardHeader
          title="Importer un dossier employé"
          subtitle="Dossier employé (Chrome/Edge) — fichiers à la racine ou en sous-dossiers ; ChatGPT propose le classement"
        />
        <div className="mt-3 flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:items-end">
          <label className="flex flex-col gap-1 text-sm min-w-[200px]">
            <span className="font-medium text-earth-700">Employé (optionnel)</span>
            <select
              className="rounded-lg border border-warm-200 px-3 py-2 text-sm bg-white"
              value={uploadEmployeeId}
              onChange={(e) => setUploadEmployeeId(e.target.value)}
              disabled={importing}
            >
              <option value="">Détecter depuis le dossier</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.prenom} {emp.nom} (#{emp.id})
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-col gap-1 text-sm">
            <span className="font-medium text-earth-700">Dossier</span>
            <input
              ref={folderInputRef}
              type="file"
              webkitdirectory=""
              directory=""
              multiple
              className="hidden"
              onChange={handleFolderChange}
              disabled={importing}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={importing}
              onClick={() => folderInputRef.current?.click()}
            >
              <Upload className="w-4 h-4" />
              Choisir un dossier
            </Button>
            {selectedFolderFiles.length > 0 && (
              <span className="text-xs text-earth-600">
                {folderLabel} — {selectedFolderFiles.length} fichier(s)
              </span>
            )}
          </div>

          <div className="sm:ml-auto">
            <Button
              type="button"
              size="sm"
              disabled={importing || !selectedFolderFiles.length}
              onClick={handleStartImport}
            >
              <Upload className="w-4 h-4" />
              {importing ? 'Importation…' : 'Lancer l\'importation'}
            </Button>
          </div>
        </div>

        {(showProgress || progress.percent > 0) && (
          <div className="mt-4 pt-4 border-t border-warm-100">
            <ImportProgressBar
              percent={progress.percent}
              phase={progress.phase}
              message={progress.message}
              status={activeJobStatus?.status}
            />
          </div>
        )}
      </Card>

      {(debugData || debugLoading) && (
        <Card padding>
          <CardHeader title="Diagnostic import" />
          <ImportDebugPanel
            debug={debugData}
            loading={debugLoading}
            onRefresh={selectedJobId ? () => loadDebug(selectedJobId) : undefined}
          />
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card padding className="lg:col-span-1">
          <CardHeader title="Lots d'import" />
          <ul className="space-y-2 max-h-96 overflow-y-auto">
            {jobs.map((j) => {
              const jStats = parseJobStats(j);
              const title = formatJobTitle(j);
              return (
                <li key={j.id}>
                  <div
                    className={`rounded-xl border ${
                      selectedJobId === j.id ? 'border-brand-300 bg-brand-50' : 'border-warm-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectJob(j.id)}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-warm-50 rounded-xl"
                    >
                      <div className="font-semibold text-earth-800 pr-8">{title}</div>
                      <div className="text-xs text-earth-600 mt-1">
                        Import #{j.id} · {j.source || 'UPLOAD'} · {j.status} · {j.suggestion_count || 0} suggestions
                      </div>
                      {jStats.parcours && (
                        <div className="text-xs text-earth-500 mt-0.5">
                          Parcours : {jStats.parcours === 'titulaire' ? 'Titulaire' : 'Démarche'}
                        </div>
                      )}
                      {(jStats.filesScanned > 0 || jStats.filesSkipped > 0) && (
                        <div className="text-xs text-earth-500 mt-0.5">
                          {jStats.filesScanned || 0} scanné(s) · {jStats.filesSkipped || 0} ignoré(s)
                        </div>
                      )}
                    </button>
                    <div className="flex justify-end px-2 pb-2 -mt-1">
                      <button
                        type="button"
                        onClick={(e) => handleDeleteJob(j, e)}
                        disabled={j.status === 'RUNNING'}
                        className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline focus-ring rounded disabled:opacity-40 disabled:no-underline"
                        title={j.status === 'RUNNING' ? 'Import en cours' : 'Supprimer ce lot'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Supprimer
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card padding className="lg:col-span-2">
          <CardHeader title="Relecture des suggestions" />
          {!jobDetail ? (
            <p className="text-sm text-earth-600">Sélectionnez un lot.</p>
          ) : (
            <>
              {(jobDetail.employeeIds || []).length === 0 && jobDetail.status !== 'RUNNING' && (
                <p className="text-sm text-amber-800 mb-3">
                  Aucun employé pour ce lot — ouvrez le diagnostic pour comprendre pourquoi.
                </p>
              )}
              <div className="flex flex-wrap gap-2 mb-4 items-center">
                {(jobDetail.employeeIds || []).map((empId) => {
                  const emp = employeeById[empId];
                  const label = emp ? formatEmployeeName(emp) : `Employé #${empId}`;
                  return (
                    <Button
                      key={empId}
                      type="button"
                      size="sm"
                      variant={selectedEmployeeId === empId ? 'primary' : 'secondary'}
                      onClick={() => handleSelectEmployee(empId)}
                    >
                      {label}
                    </Button>
                  );
                })}
                {primaryEmployeeId && (
                  <Link
                    to={`/personnel/${primaryEmployeeId}`}
                    className="inline-flex items-center gap-1 text-sm text-brand-600 hover:underline ml-auto"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Voir la fiche
                  </Link>
                )}
              </div>

              {reviewData && (
                <>
                  <p className="text-sm text-earth-700 mb-3">
                    {reviewData.employee.prenom} {reviewData.employee.nom}
                  </p>
                  <div className="flex gap-2 mb-3">
                    <Button type="button" size="sm" variant="secondary" onClick={acceptAll}>
                      Tout accepter
                    </Button>
                    <Button type="button" size="sm" onClick={handleApply}>
                      Appliquer la sélection
                    </Button>
                  </div>

                  {fileSuggestions.length > 0 && (
                    <div className="mb-6">
                      <h3 className="text-sm font-semibold text-earth-800 mb-2">Classement des documents</h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-left text-xs text-earth-600 border-b border-warm-200">
                              <th className="py-2 pr-2">OK</th>
                              <th className="py-2 pr-2">Fichier</th>
                              <th className="py-2 pr-2">Catégorie actuelle</th>
                              <th className="py-2 pr-2">Proposée (ChatGPT)</th>
                              <th className="py-2">Catégorie finale</th>
                            </tr>
                          </thead>
                          <tbody>
                            {fileSuggestions.map((s) => (
                              <tr key={s.id} className="border-b border-warm-100">
                                <td className="py-2 pr-2">
                                  {s.status === 'PENDING' ? (
                                    <input
                                      type="checkbox"
                                      checked={!!selections[s.id]?.accepted}
                                      onChange={(e) => toggleSuggestion(s.id, e.target.checked)}
                                    />
                                  ) : s.status === 'ACCEPTED' ? (
                                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                                  ) : (
                                    <XCircle className="w-4 h-4 text-stone-400" />
                                  )}
                                </td>
                                <td className="py-2 pr-2 font-medium">{s.source_file || '—'}</td>
                                <td className="py-2 pr-2 text-earth-600">
                                  {categoryLabel(dossierCategories, s.current_value)}
                                </td>
                                <td className="py-2 pr-2">
                                  {categoryLabel(dossierCategories, s.suggested_value)}
                                  {s.reason && (
                                    <span className="block text-xs text-earth-500 mt-0.5">{s.reason}</span>
                                  )}
                                </td>
                                <td className="py-2">
                                  <select
                                    className="w-full rounded-lg border border-warm-200 px-2 py-1 text-sm bg-white"
                                    value={selections[s.id]?.finalValue ?? s.suggested_value ?? ''}
                                    disabled={s.status !== 'PENDING'}
                                    onChange={(e) => editValue(s.id, e.target.value)}
                                  >
                                    {dossierCategories.map((cat) => (
                                      <option key={cat.key} value={cat.key}>{cat.label}</option>
                                    ))}
                                  </select>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {fieldSuggestions.length > 0 && (
                  <div className="overflow-x-auto">
                    <h3 className="text-sm font-semibold text-earth-800 mb-2">Champs employé / titulaire</h3>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs text-earth-600 border-b border-warm-200">
                          <th className="py-2 pr-2">OK</th>
                          <th className="py-2 pr-2">Champ</th>
                          <th className="py-2 pr-2">Actuel</th>
                          <th className="py-2 pr-2">Proposé</th>
                          <th className="py-2">Valeur finale</th>
                        </tr>
                      </thead>
                      <tbody>
                        {fieldSuggestions.map((s) => (
                          <tr key={s.id} className="border-b border-warm-100">
                            <td className="py-2 pr-2">
                              {s.status === 'PENDING' ? (
                                <input
                                  type="checkbox"
                                  checked={!!selections[s.id]?.accepted}
                                  onChange={(e) => toggleSuggestion(s.id, e.target.checked)}
                                />
                              ) : s.status === 'ACCEPTED' ? (
                                <CheckCircle className="w-4 h-4 text-emerald-600" />
                              ) : (
                                <XCircle className="w-4 h-4 text-stone-400" />
                              )}
                            </td>
                            <td className="py-2 pr-2 font-medium">{fieldLabel(s.field_path, s.source_file)}</td>
                            <td className="py-2 pr-2 text-earth-600">{s.current_value || s.currentValueLive || '—'}</td>
                            <td className="py-2 pr-2">{s.suggested_value || '—'}</td>
                            <td className="py-2">
                              <input
                                className="w-full rounded-lg border border-warm-200 px-2 py-1 text-sm"
                                value={selections[s.id]?.finalValue ?? ''}
                                disabled={s.status !== 'PENDING'}
                                onChange={(e) => editValue(s.id, e.target.value)}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  )}
                </>
              )}
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
