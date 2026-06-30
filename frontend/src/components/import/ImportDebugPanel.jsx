import Button from '../ui/Button';
import Badge from '../ui/Badge';

const HEALTH_STYLES = {
  ok: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  blocked: 'bg-red-50 text-red-800 border-red-200',
};

const OCR_STATUS_HINT = {
  OK: 'Texte extrait',
  EMPTY: 'Aucun texte lisible',
  ERROR: 'Erreur d\'extraction',
};

export default function ImportDebugPanel({ debug, onRefresh, loading }) {
  if (!debug) {
    return (
      <p className="text-sm text-earth-600">Aucun diagnostic disponible.</p>
    );
  }

  const { checks, warnings, errors, debugLog, files, stats } = debug;
  const health = checks?.health || 'warning';
  const healthClass = HEALTH_STYLES[health] || HEALTH_STYLES.warning;

  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center rounded-lg border px-2 py-1 text-xs font-semibold ${healthClass}`}>
          Santé : {health}
        </span>
        {checks?.folderName && (
          <Badge>Dossier : {checks.folderName}</Badge>
        )}
        {checks?.parcours && (
          <Badge>
            Parcours : {checks.parcours === 'titulaire' ? 'Titulaire' : 'Démarche'}
          </Badge>
        )}
        {onRefresh && (
          <Button type="button" size="sm" variant="secondary" onClick={onRefresh} disabled={loading}>
            Rafraîchir debug
          </Button>
        )}
      </div>

      {checks?.parcoursReason && (
        <p className="text-xs text-earth-600">{checks.parcoursReason}</p>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <div className="rounded-lg bg-warm-50 px-2 py-1.5">
          <div className="text-earth-500">Fichiers scannés</div>
          <div className="font-semibold text-earth-800">{stats?.filesScanned ?? 0}</div>
        </div>
        <div className="rounded-lg bg-warm-50 px-2 py-1.5">
          <div className="text-earth-500">Uploadés</div>
          <div className="font-semibold text-earth-800">{stats?.filesUploaded ?? 0}</div>
        </div>
        <div className="rounded-lg bg-warm-50 px-2 py-1.5">
          <div className="text-earth-500">Ignorés</div>
          <div className="font-semibold text-earth-800">{stats?.filesSkipped ?? 0}</div>
        </div>
        <div className="rounded-lg bg-warm-50 px-2 py-1.5">
          <div className="text-earth-500">Suggestions</div>
          <div className="font-semibold text-earth-800">{stats?.suggestions ?? 0}</div>
        </div>
      </div>

      <div className="text-xs text-earth-600 space-y-1">
        <div>OpenAI configuré : {checks?.openaiConfigured ? 'oui' : 'non'}</div>
        <div>LLM actif : {checks?.llmEnabled ? 'oui' : 'non'}</div>
        <div>IMPORT_DRY_RUN (env) : {checks?.importDryRunEnv ? 'true' : 'false'}</div>
      </div>

      {checks?.blockers?.length > 0 && (
        <div>
          <h4 className="font-semibold text-red-700 mb-1">Blocages / alertes</h4>
          <ul className="list-disc pl-5 text-red-700 space-y-1">
            {checks.blockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </div>
      )}

      {warnings?.length > 0 && (
        <div>
          <h4 className="font-semibold text-amber-800 mb-1">Avertissements</h4>
          <ul className="list-disc pl-5 text-amber-900 space-y-1">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {errors?.length > 0 && (
        <div>
          <h4 className="font-semibold text-red-700 mb-1">Erreurs fichiers</h4>
          <ul className="list-disc pl-5 text-red-700 space-y-1">
            {errors.map((e, i) => (
              <li key={`${e.file}-${i}`}>{e.file || e.folder}: {e.error}</li>
            ))}
          </ul>
        </div>
      )}

      {files?.length > 0 && (
        <div>
          <h4 className="font-semibold text-earth-800 mb-1">Fichiers ({files.length})</h4>
          <ul className="max-h-48 overflow-y-auto text-xs text-earth-600 space-y-1">
            {files.map((f) => (
              <li key={f.id} className="border-b border-warm-100 pb-1">
                <div>
                  {f.categoryKey}/{f.filename}
                  {' — '}
                  <span className={f.ocrStatus === 'OK' ? 'text-emerald-700' : f.ocrStatus === 'ERROR' ? 'text-red-700' : 'text-amber-700'}>
                    OCR {f.ocrStatus}
                  </span>
                  {f.ocrMethod && (
                    <span className="text-earth-400"> ({f.ocrMethod})</span>
                  )}
                </div>
                <div className="text-earth-500">{OCR_STATUS_HINT[f.ocrStatus] || f.ocrStatus}</div>
                {f.ocrError && (
                  <div className="text-red-600">Erreur : {f.ocrError}</div>
                )}
                {(f.dateDelivrance || f.dateExpiration) && (
                  <div className="text-earth-500">
                    {f.dateDelivrance && `Délivrance ${f.dateDelivrance}`}
                    {f.dateDelivrance && f.dateExpiration && ' · '}
                    {f.dateExpiration && `Expiration ${f.dateExpiration}`}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {debugLog?.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer font-semibold text-earth-700">Journal ({debugLog.length})</summary>
          <ul className="mt-2 max-h-40 overflow-y-auto space-y-1 text-earth-600">
            {[...debugLog].reverse().map((entry, i) => (
              <li key={`${entry.at}-${i}`}>
                <span className="text-earth-400">{entry.at?.slice(11, 19)}</span>
                {' '}
                [{entry.phase}] {entry.message}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
