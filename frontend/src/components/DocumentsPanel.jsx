import { useRef } from 'react';
import { labelEtape } from '../constants/etapes';
import { documentUrl, openAuthenticatedFile } from '../api';
import Card from './ui/Card';
import Button from './ui/Button';
import EmptyState from './ui/EmptyState';

export default function DocumentsPanel({
  employee,
  documents,
  onUpload,
  readOnly = false,
  hint,
}) {
  const fileRef = useRef(null);

  if (!employee) return null;

  const etape = employee.etapeCourante;

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="text-sm font-bold text-earth-800">
          Documents — {labelEtape(etape)}
        </h3>
        <Button
          type="button"
          disabled={!etape || readOnly || !onUpload}
          size="sm"
          onClick={() => fileRef.current?.click()}
        >
          Ajouter des documents
        </Button>
        <input
          ref={fileRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length && onUpload) onUpload(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      <ul className="border border-warm-200 rounded-xl max-h-52 overflow-y-auto divide-y divide-warm-100">
        {documents.length === 0 && (
          <li><EmptyState title="Aucun document" /></li>
        )}
        {documents.map((doc) => (
          <li key={doc.name}>
            <button
              type="button"
              onClick={() => openAuthenticatedFile(documentUrl(employee.id, etape, doc.name))}
              className="block w-full text-left px-3 py-2 text-sm font-medium text-brand-600 hover:bg-warm-50"
            >
              {doc.name}
            </button>
          </li>
        ))}
      </ul>
      {hint && <p className="mt-2 text-sm text-earth-600">{hint}</p>}
    </Card>
  );
}
