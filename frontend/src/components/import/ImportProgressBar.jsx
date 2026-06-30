const PHASE_LABELS = {
  staging: 'Préparation',
  scanning: 'Analyse du dossier',
  ocr: 'OCR des documents',
  llm: 'Enrichissement IA',
  done: 'Terminé',
  failed: 'Échec',
};

export default function ImportProgressBar({ percent = 0, phase, message, status }) {
  const safePercent = Math.min(100, Math.max(0, Number(percent) || 0));
  const phaseLabel = PHASE_LABELS[phase] || phase || 'Traitement';
  const isFailed = status === 'FAILED' || phase === 'failed';
  const isDone = status === 'PENDING_REVIEW' || status === 'APPLIED' || phase === 'done';

  const barColor = isFailed
    ? 'bg-red-500'
    : isDone
      ? 'bg-emerald-500'
      : 'bg-brand-500';

  return (
    <div className="space-y-2">
      <div className="flex justify-between text-xs font-medium text-earth-700">
        <span>{phaseLabel}</span>
        <span>{safePercent}%</span>
      </div>
      <div className="h-2.5 w-full rounded-full bg-warm-100 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${safePercent}%` }}
        />
      </div>
      {message && (
        <p className={`text-xs ${isFailed ? 'text-red-700' : 'text-earth-600'}`}>{message}</p>
      )}
    </div>
  );
}
