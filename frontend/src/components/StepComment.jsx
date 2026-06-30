import { useEffect, useState } from 'react';
import Card from './ui/Card';
import Button from './ui/Button';
import RelanceDeadlineTimer from './RelanceDeadlineTimer';

function formatDateTime(iso) {
  if (!iso) return 'Non validée';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `Validée le ${d.toLocaleDateString('fr-FR')} ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
}

export default function StepComment({
  employee,
  onToggleDone,
  onSaveComment,
  onRelance,
  hint,
  setHint,
}) {
  const [editing, setEditing] = useState(false);
  const [comment, setComment] = useState('');

  const etape = employee?.etapeCourante;
  const step = employee?.etapes?.[etape];
  const canRelance = etape === 'RELANCE_1' || etape === 'RELANCE_2';

  useEffect(() => {
    setComment(step?.commentaire || '');
    setEditing(false);
  }, [employee?.id, etape, step?.commentaire]);

  if (!employee) return null;

  async function handleSave() {
    if (!onSaveComment) return;
    await onSaveComment(comment);
    setEditing(false);
    setHint('Commentaire enregistré ✅');
  }

  const readOnly = !onToggleDone;

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 font-semibold text-earth-800 text-sm">
          <input
            type="checkbox"
            checked={!!step?.done}
            onChange={(e) => onToggleDone?.(e.target.checked)}
            disabled={readOnly}
            className="w-4 h-4 rounded border-warm-300 text-brand-600 focus-ring"
          />
          Étape validée
        </label>
        <span className="text-sm text-earth-600">
          {formatDateTime(step?.doneAt)}
        </span>
        <RelanceDeadlineTimer employee={employee} />
        {onRelance && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!canRelance}
            onClick={onRelance}
            className="ml-auto"
          >
            Relancer ✉
          </Button>
        )}
      </div>

      <hr className="border-warm-200" />

      <p className="text-sm font-bold text-earth-800">Commentaire de l&apos;étape</p>
      {!readOnly && (
        <div className="flex gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={editing}
            onClick={() => setEditing(true)}
          >
            Modifier
          </Button>
          <Button
            type="button"
            variant="success"
            size="sm"
            disabled={!editing}
            onClick={handleSave}
          >
            OK
          </Button>
        </div>
      )}
      <textarea
        className="w-full rounded-xl border border-warm-200 bg-white p-3 text-sm min-h-[100px] focus-ring"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        readOnly={readOnly || !editing}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && editing) {
            e.preventDefault();
            handleSave();
          }
        }}
      />
      {hint && <p className="text-sm text-earth-600">{hint}</p>}
    </Card>
  );
}
