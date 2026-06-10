import { useState } from 'react';
import { Sparkles, Loader2 } from 'lucide-react';
import {
  IdCard, BookOpen, Heart, FileCheck, Shield, HardHat, Car, Home, Camera, File,
} from 'lucide-react';
import StatusBadge from './StatusBadge';
import { titulaireDocumentUrl } from '../../api';

const ICONS = {
  IdCard, BookOpen, Heart, FileCheck, Shield, HardHat, Car, Home, Camera,
};

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR');
}

const CONFIDENCE_LABELS = {
  high: 'Confiance élevée',
  medium: 'Confiance moyenne',
  low: 'Confiance faible',
  none: '',
};

export default function DocumentCard({
  employeeId,
  doc,
  iconName,
  onUpload,
  onDateChange,
  onDelivranceChange,
  onAnalyze,
  onRemove,
  isCustom,
  analyzing = false,
  lastExtraction,
}) {
  const [uploading, setUploading] = useState(false);

  if (doc.ignored) return null;

  const Icon = ICONS[iconName] || File;
  const showExtraction = lastExtraction && (
    lastExtraction.dateDelivrance || lastExtraction.dateExpiration
  );

  async function handleUpload(key, files) {
    setUploading(true);
    try {
      await onUpload(key, files);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="rounded-xl border-2 border-slate-200 bg-white p-3 shadow-sm flex flex-col gap-2">
      <div className="flex items-start gap-2">
        <div className="rounded-lg bg-slate-100 p-2 shrink-0">
          <Icon className="w-5 h-5 text-slate-600" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-black text-sm text-slate-900 truncate">{doc.label}</p>
          <StatusBadge status={doc.status} className="mt-1" />
        </div>
        {isCustom && onRemove && (
          <button
            type="button"
            onClick={() => onRemove(doc.key)}
            className="text-xs text-red-600 font-bold hover:underline shrink-0"
          >
            ✕
          </button>
        )}
      </div>

      {showExtraction && (
        <div className="rounded-lg bg-violet-50 border border-violet-200 px-2.5 py-2 text-xs">
          <p className="font-black text-violet-800 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" />
            Lecture intelligente
            {CONFIDENCE_LABELS[lastExtraction.confidence] && (
              <span className="font-bold text-violet-600">
                ({CONFIDENCE_LABELS[lastExtraction.confidence]})
              </span>
            )}
          </p>
          <p className="text-violet-700 mt-1 font-medium">
            {lastExtraction.dateDelivrance && (
              <span>Délivrance : {formatDate(lastExtraction.dateDelivrance)}</span>
            )}
            {lastExtraction.dateDelivrance && lastExtraction.dateExpiration && ' • '}
            {lastExtraction.dateExpiration && (
              <span>Expiration : {formatDate(lastExtraction.dateExpiration)}</span>
            )}
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-xs font-bold text-slate-500">Délivrance</label>
          <input
            type="date"
            className="w-full mt-0.5 rounded-lg border border-slate-300 px-2 py-1 text-sm"
            value={doc.dateDelivrance?.slice(0, 10) || ''}
            onChange={(e) => onDelivranceChange(doc.key, e.target.value || null)}
          />
        </div>
        <div>
          <label className="text-xs font-bold text-slate-500">Expiration</label>
          <input
            type="date"
            className="w-full mt-0.5 rounded-lg border border-slate-300 px-2 py-1 text-sm"
            value={doc.dateExpiration?.slice(0, 10) || ''}
            onChange={(e) => onDateChange(doc.key, e.target.value || null)}
          />
        </div>
      </div>
      {doc.daysRemaining != null && (
        <p className="text-xs font-bold text-slate-500">
          {doc.daysRemaining < 0
            ? `Expiré (${Math.abs(doc.daysRemaining)} j)`
            : `${doc.daysRemaining} j restants`}
        </p>
      )}

      <div className="flex flex-wrap gap-2 mt-auto">
        {doc.fichier && (
          <>
            <a
              href={titulaireDocumentUrl(employeeId, doc.key, doc.fichier)}
              target="_blank"
              rel="noreferrer"
              className="flex-1 min-w-[80px] text-center rounded-lg bg-blue-100 text-blue-700 font-bold text-xs py-2 hover:bg-blue-200"
            >
              Consulter
            </a>
            {onAnalyze && (
              <button
                type="button"
                onClick={() => onAnalyze(doc.key)}
                disabled={analyzing || uploading}
                className="flex-1 min-w-[80px] flex items-center justify-center gap-1 rounded-lg bg-violet-100 text-violet-700 font-bold text-xs py-2 hover:bg-violet-200 disabled:opacity-50"
              >
                {analyzing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                Analyser
              </button>
            )}
          </>
        )}
        <label className={`flex-1 min-w-[80px] text-center rounded-lg font-bold text-xs py-2 cursor-pointer ${
          uploading
            ? 'bg-slate-100 text-slate-400'
            : 'bg-orange-100 text-orange-700 hover:bg-orange-200'
        }`}>
          {uploading ? 'Analyse…' : 'Déposer'}
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.bmp,.tiff,.tif"
            className="hidden"
            disabled={uploading}
            onChange={(e) => {
              const files = e.target.files;
              if (files?.length) handleUpload(doc.key, files);
              e.target.value = '';
            }}
          />
        </label>
      </div>
    </div>
  );
}
