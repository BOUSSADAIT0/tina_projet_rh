import { useState } from 'react';
import { Sparkles, Loader2, ArrowRightLeft } from 'lucide-react';
import {
  IdCard, BookOpen, Heart, FileCheck, Shield, HardHat, Car, Home, Camera, File,
} from 'lucide-react';
import StatusBadge from './StatusBadge';
import { titulaireDocumentUrl, openAuthenticatedFile } from '../../api';
import Card from '../ui/Card';
import Input from '../ui/Input';
import Button from '../ui/Button';
import Badge from '../ui/Badge';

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
  onDeleteFile,
  onMoveFile,
  moveTargets = [],
  readOnly = false,
  isCustom,
  analyzing = false,
  lastExtraction,
}) {
  const [uploading, setUploading] = useState(false);
  const [openingFile, setOpeningFile] = useState(null);
  const [movingFile, setMovingFile] = useState(null);
  const [moveTarget, setMoveTarget] = useState('');
  const [moveError, setMoveError] = useState('');

  if (doc.ignored) return null;

  const Icon = ICONS[iconName] || File;
  const showExtraction = lastExtraction && (
    lastExtraction.dateDelivrance || lastExtraction.dateExpiration
  );
  const canMove = onMoveFile && moveTargets.length > 0 && !readOnly;

  async function handleOpenFile(fname) {
    setOpeningFile(fname);
    try {
      await openAuthenticatedFile(titulaireDocumentUrl(employeeId, doc.key, fname));
    } finally {
      setOpeningFile(null);
    }
  }

  async function handleUpload(key, files) {
    setUploading(true);
    try {
      await onUpload(key, files);
    } finally {
      setUploading(false);
    }
  }

  async function handleMove(fname) {
    if (!moveTarget || moveTarget === doc.key) {
      setMoveError('Choisissez une autre carte document');
      return;
    }
    setMoveError('');
    try {
      await onMoveFile(doc.key, fname, moveTarget);
      setMovingFile(null);
      setMoveTarget('');
    } catch (err) {
      setMoveError(err.message || 'Déplacement impossible');
    }
  }

  return (
    <Card className="!p-3 flex flex-col gap-2" padding={false}>
      <div className="flex items-start gap-2">
        <div className="rounded-lg bg-warm-100 p-2 shrink-0">
          <Icon className="w-5 h-5 text-earth-600" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-sm text-earth-800 truncate">{doc.label}</p>
          <StatusBadge status={doc.status} className="mt-1" />
        </div>
        {isCustom && onRemove && (
          <button
            type="button"
            onClick={() => onRemove(doc.key)}
            className="text-xs text-red-600 font-semibold hover:underline shrink-0 focus-ring rounded"
          >
            ✕
          </button>
        )}
      </div>

      {showExtraction && (
        <div className="rounded-lg bg-brand-50 border border-brand-200 px-2.5 py-2 text-xs">
          <p className="font-bold text-brand-800 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" />
            Lecture intelligente
            {CONFIDENCE_LABELS[lastExtraction.confidence] && (
              <span className="font-medium text-brand-600">
                ({CONFIDENCE_LABELS[lastExtraction.confidence]})
              </span>
            )}
          </p>
          <p className="text-brand-700 mt-1">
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
        <Input
          type="date"
          label="Délivrance"
          value={doc.dateDelivrance?.slice(0, 10) || ''}
          onChange={(e) => onDelivranceChange?.(doc.key, e.target.value || null)}
          disabled={readOnly || !onDelivranceChange}
        />
        <Input
          type="date"
          label="Expiration"
          value={doc.dateExpiration?.slice(0, 10) || ''}
          onChange={(e) => onDateChange?.(doc.key, e.target.value || null)}
          disabled={readOnly || !onDateChange}
        />
      </div>
      {doc.daysRemaining != null && (
        <p className="text-xs font-medium text-earth-600">
          {doc.daysRemaining < 0
            ? `Expiré (${Math.abs(doc.daysRemaining)} j)`
            : `${doc.daysRemaining} j restants`}
        </p>
      )}

      {moveError && (
        <p className="text-xs text-red-600 font-medium">{moveError}</p>
      )}

      {doc.fichiers && doc.fichiers.length > 0 && (
        <ul className="space-y-1 text-xs">
          {doc.fichiers.map((fname) => (
            <li key={fname} className="rounded-lg bg-warm-50 px-2 py-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => handleOpenFile(fname)}
                    disabled={openingFile === fname}
                    className="truncate text-brand-700 font-medium hover:underline text-left disabled:opacity-50"
                  >
                    {fname}
                  </button>
                  {doc.fichier === fname && (
                    <Badge className="!text-[10px] !px-1.5 !py-0 shrink-0">Principal</Badge>
                  )}
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  {canMove && (
                    <button
                      type="button"
                      className="p-1 rounded text-earth-700 hover:bg-warm-100"
                      title="Déplacer vers…"
                      onClick={() => {
                        setMovingFile(movingFile === fname ? null : fname);
                        setMoveTarget('');
                        setMoveError('');
                      }}
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {onDeleteFile && (
                    <button
                      type="button"
                      className="text-red-600 font-semibold px-1"
                      onClick={() => onDeleteFile(doc.key, fname)}
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
              {canMove && movingFile === fname && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-warm-200">
                  <select
                    className="flex-1 min-w-[120px] text-xs rounded-lg border border-earth-200 px-2 py-1 bg-white"
                    value={moveTarget}
                    onChange={(e) => setMoveTarget(e.target.value)}
                  >
                    <option value="">Déplacer vers…</option>
                    {moveTargets.map((t) => (
                      <option key={t.key} value={t.key}>{t.label}</option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={!moveTarget}
                    onClick={() => handleMove(fname)}
                  >
                    Déplacer
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap gap-2 mt-auto">
        {doc.fichier && onAnalyze && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onAnalyze(doc.key)}
            disabled={analyzing || uploading}
            className="flex-1 min-w-[80px]"
          >
            {analyzing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            Analyser
          </Button>
        )}
        {!readOnly && (
        <label className={`flex-1 min-w-[80px] text-center rounded-xl font-semibold text-xs py-2.5 cursor-pointer min-h-[44px] flex items-center justify-center border ${
          uploading
            ? 'bg-warm-100 text-earth-400 border-warm-200'
            : 'bg-brand-600 text-white hover:bg-brand-700 border-brand-600'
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
        )}
      </div>
    </Card>
  );
}
