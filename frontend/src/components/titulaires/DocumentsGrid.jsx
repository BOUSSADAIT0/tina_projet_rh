import { useState } from 'react';
import { Plus } from 'lucide-react';
import { DOCUMENT_TYPES } from '../../constants/documents';
import DocumentCard from './DocumentCard';

export default function DocumentsGrid({
  employee,
  onUpload,
  onDateChange,
  onDelivranceChange,
  onAnalyze,
  onAddCustom,
  onRemoveCustom,
  analyzingKey,
  extractions,
}) {
  const [customLabel, setCustomLabel] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  if (!employee?.titulaire) return null;

  const docs = employee.titulaire.documents || [];
  const iconMap = Object.fromEntries(DOCUMENT_TYPES.map((d) => [d.key, d.icon]));

  return (
    <div className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <h3 className="font-black text-slate-900">Documents administratifs</h3>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="ml-auto flex items-center gap-1 rounded-lg bg-slate-100 text-slate-700 font-bold text-sm px-3 py-1.5 hover:bg-slate-200"
        >
          <Plus className="w-4 h-4" />
          Document personnalisé
        </button>
      </div>

      {showAdd && (
        <div className="flex gap-2 mb-4">
          <input
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            placeholder="Nom du document…"
            value={customLabel}
            onChange={(e) => setCustomLabel(e.target.value)}
          />
          <button
            type="button"
            onClick={async () => {
              if (customLabel.trim()) {
                await onAddCustom(customLabel.trim());
                setCustomLabel('');
                setShowAdd(false);
              }
            }}
            className="rounded-lg bg-green-500 text-white font-black px-4 py-2 text-sm"
          >
            Ajouter
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {docs.map((doc) => (
          <DocumentCard
            key={doc.key}
            employeeId={employee.id}
            doc={doc}
            iconName={iconMap[doc.key]}
            onUpload={onUpload}
            onDateChange={onDateChange}
            onDelivranceChange={onDelivranceChange}
            onAnalyze={onAnalyze}
            onRemove={onRemoveCustom}
            isCustom={doc.key.startsWith('custom_')}
            analyzing={analyzingKey === doc.key}
            lastExtraction={extractions?.[doc.key]}
          />
        ))}
      </div>
    </div>
  );
}
