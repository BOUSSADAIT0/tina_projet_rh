import { useRef, useState } from 'react';
import { ExternalLink, Trash2, Upload, ArrowRightLeft } from 'lucide-react';
import Button from '../ui/Button';
import {
  dossierRhFileUrl,
  deleteDossierRhFile,
  uploadDossierRhFiles,
  openAuthenticatedFile,
  moveDossierRhFile,
} from '../../api';

export default function CategoryFileList({
  employeeId,
  categoryKey,
  files = [],
  onChange,
  disabled = false,
  canDelete = false,
  canMove = false,
  allCategories = [],
}) {
  const inputRef = useRef(null);
  const [opening, setOpening] = useState(null);
  const [openError, setOpenError] = useState('');
  const [moving, setMoving] = useState(null);
  const [moveTarget, setMoveTarget] = useState('');
  const [moveError, setMoveError] = useState('');

  const handleUpload = async (e) => {
    const selected = [...(e.target.files || [])];
    if (!selected.length) return;
    await uploadDossierRhFiles(employeeId, categoryKey, selected);
    if (onChange) await onChange();
    e.target.value = '';
  };

  const handleDelete = async (filename) => {
    if (!window.confirm(`Supprimer ${filename} ?`)) return;
    await deleteDossierRhFile(employeeId, categoryKey, filename);
    if (onChange) await onChange();
  };

  async function handleOpen(filename) {
    setOpenError('');
    setOpening(filename);
    try {
      await openAuthenticatedFile(
        dossierRhFileUrl(employeeId, categoryKey, filename),
      );
    } catch (err) {
      setOpenError(err.message || 'Impossible d\'ouvrir le fichier');
    } finally {
      setOpening(null);
    }
  }

  async function handleMove(filename) {
    if (!moveTarget || moveTarget === categoryKey) {
      setMoveError('Choisissez une catégorie différente');
      return;
    }
    setMoveError('');
    setMoving(filename);
    try {
      await moveDossierRhFile(employeeId, {
        filename,
        fromCategoryKey: categoryKey,
        toCategoryKey: moveTarget,
      });
      setMoving(null);
      setMoveTarget('');
      if (onChange) await onChange();
    } catch (err) {
      setMoveError(err.message || 'Déplacement impossible');
    } finally {
      setMoving(null);
    }
  }

  const otherCategories = allCategories.filter((c) => c.key !== categoryKey);

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        onChange={handleUpload}
        disabled={disabled}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        >
          <Upload className="w-3.5 h-3.5 mr-1" />
          Ajouter
        </Button>
      </div>
      {openError && (
        <p className="text-xs text-red-600 font-medium">{openError}</p>
      )}
      {moveError && (
        <p className="text-xs text-red-600 font-medium">{moveError}</p>
      )}
      {files.length === 0 ? (
        <p className="text-xs text-earth-500">Aucun fichier</p>
      ) : (
        <ul className="space-y-1">
          {files.map((file) => (
            <li
              key={file.id || file.filename}
              className="rounded-lg border border-earth-200 bg-white px-3 py-2 text-sm space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-medium text-earth-800">{file.filename}</span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpen(file.filename)}
                    disabled={opening === file.filename}
                    className="p-1.5 rounded-md text-brand-700 hover:bg-brand-50 disabled:opacity-50"
                    title="Consulter"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </button>
                  {canMove && otherCategories.length > 0 && (
                    <button
                      type="button"
                      className="p-1.5 rounded-md text-earth-700 hover:bg-earth-50"
                      title="Déplacer vers…"
                      onClick={() => {
                        setMoving(moving === file.filename ? null : file.filename);
                        setMoveTarget('');
                        setMoveError('');
                      }}
                    >
                      <ArrowRightLeft className="w-4 h-4" />
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      className="p-1.5 rounded-md text-red-600 hover:bg-red-50"
                      onClick={() => handleDelete(file.filename)}
                      disabled={disabled}
                      title="Supprimer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              {canMove && moving === file.filename && (
                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-earth-100">
                  <select
                    className="flex-1 min-w-[140px] text-xs rounded-lg border border-earth-200 px-2 py-1.5 bg-white"
                    value={moveTarget}
                    onChange={(e) => setMoveTarget(e.target.value)}
                  >
                    <option value="">Déplacer vers…</option>
                    {otherCategories.map((cat) => (
                      <option key={cat.key} value={cat.key}>{cat.label}</option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={!moveTarget}
                    onClick={() => handleMove(file.filename)}
                  >
                    Déplacer
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
