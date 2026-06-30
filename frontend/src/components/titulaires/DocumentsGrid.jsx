import { useState } from 'react';
import { Plus } from 'lucide-react';
import { DOCUMENT_TYPES } from '../../constants/documents';
import DocumentCard from './DocumentCard';
import Card, { CardHeader } from '../ui/Card';
import Input from '../ui/Input';
import Button from '../ui/Button';

export default function DocumentsGrid({
  employee,
  onUpload,
  onDateChange,
  onDelivranceChange,
  onAnalyze,
  onAddCustom,
  onRemoveCustom,
  onDeleteFile,
  onMoveFile,
  readOnly = false,
  analyzingKey,
  extractions,
}) {
  const [customLabel, setCustomLabel] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  if (!employee?.titulaire) return null;

  const docs = (employee.titulaire.documents || []).filter((d) => !d.ignored);
  const iconMap = Object.fromEntries(DOCUMENT_TYPES.map((d) => [d.key, d.icon]));
  const allMoveTargets = docs.map((d) => ({ key: d.key, label: d.label }));

  return (
    <Card>
      <CardHeader
        title="Documents administratifs"
        action={!readOnly ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowAdd(!showAdd)}
          >
            <Plus className="w-4 h-4" />
            Personnalisé
          </Button>
        ) : null}
      />

      {showAdd && !readOnly && (
        <div className="flex gap-2 mb-4">
          <Input
            className="flex-1"
            placeholder="Nom du document…"
            value={customLabel}
            onChange={(e) => setCustomLabel(e.target.value)}
          />
          <Button
            type="button"
            size="sm"
            variant="success"
            onClick={async () => {
              if (customLabel.trim()) {
                await onAddCustom(customLabel.trim());
                setCustomLabel('');
                setShowAdd(false);
              }
            }}
          >
            Ajouter
          </Button>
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
            onDeleteFile={readOnly ? null : onDeleteFile}
            onMoveFile={readOnly ? null : onMoveFile}
            moveTargets={allMoveTargets.filter((t) => t.key !== doc.key)}
            readOnly={readOnly}
            isCustom={doc.key.startsWith('custom_')}
            analyzing={analyzingKey === doc.key}
            lastExtraction={extractions?.[doc.key]}
          />
        ))}
      </div>
    </Card>
  );
}
