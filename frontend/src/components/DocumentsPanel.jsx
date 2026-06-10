import { useRef } from 'react';
import { ETAPES, labelEtape } from '../constants/etapes';
import { documentUrl } from '../api';

export default function DocumentsPanel({
  employee,
  etapeDocs,
  onEtapeDocsChange,
  documents,
  onUpload,
  hint,
}) {
  const fileRef = useRef(null);

  if (!employee) return null;

  return (
    <div className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="text-sm font-black text-slate-900 mb-3">Documents (par étape)</h3>
      <div className="flex flex-wrap gap-2 mb-3">
        <select
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold min-w-[200px]"
          value={etapeDocs || ''}
          onChange={(e) => onEtapeDocsChange(e.target.value)}
        >
          <option value="">Choisir une étape</option>
          {ETAPES.map((s) => (
            <option key={s.key} value={s.key}>{s.label}</option>
          ))}
        </select>
        <button
          type="button"
          disabled={!etapeDocs}
          onClick={() => fileRef.current?.click()}
          className="rounded-xl bg-orange-500 text-white font-black px-4 py-2 text-sm disabled:opacity-40"
        >
          Ajouter des documents
        </button>
        <input
          ref={fileRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) onUpload(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      <ul className="border border-slate-200 rounded-xl max-h-52 overflow-y-auto divide-y divide-slate-100">
        {documents.length === 0 && (
          <li className="px-3 py-4 text-sm text-slate-500">Aucun document</li>
        )}
        {documents.map((doc) => (
          <li key={doc.name}>
            <a
              href={documentUrl(employee.id, etapeDocs, doc.name)}
              target="_blank"
              rel="noopener noreferrer"
              className="block px-3 py-2 text-sm font-bold text-blue-600 hover:bg-slate-50"
            >
              {doc.name}
            </a>
          </li>
        ))}
      </ul>
      {hint && <p className="mt-2 text-sm font-bold text-slate-600">{hint}</p>}
      {etapeDocs && (
        <p className="mt-1 text-xs text-slate-400">
          Étape : {labelEtape(etapeDocs)}
        </p>
      )}
    </div>
  );
}
