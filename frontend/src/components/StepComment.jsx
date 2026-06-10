import { useEffect, useState } from 'react';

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
    await onSaveComment(comment);
    setEditing(false);
    setHint('Commentaire enregistré ✅');
  }

  return (
    <div className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 font-black text-slate-900 text-sm">
          <input
            type="checkbox"
            checked={!!step?.done}
            onChange={(e) => onToggleDone(e.target.checked)}
            className="w-4 h-4"
          />
          Étape validée
        </label>
        <span className="text-sm font-bold text-slate-600">
          {formatDateTime(step?.doneAt)}
        </span>
        <button
          type="button"
          disabled={!canRelance}
          onClick={onRelance}
          className="ml-auto rounded-xl bg-slate-900 text-white font-black px-4 py-2 text-sm disabled:opacity-40"
        >
          Relancer ✉
        </button>
      </div>

      <hr className="border-slate-200" />

      <p className="text-sm font-black text-slate-900">Commentaire de l&apos;étape</p>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={editing}
          onClick={() => setEditing(true)}
          className="rounded-xl bg-slate-100 text-slate-900 font-black px-3 py-2 text-sm disabled:opacity-40"
        >
          Modifier
        </button>
        <button
          type="button"
          disabled={!editing}
          onClick={handleSave}
          className="rounded-xl bg-green-500 text-white font-black px-3 py-2 text-sm disabled:opacity-40"
        >
          OK
        </button>
      </div>
      <textarea
        className="w-full rounded-xl border border-slate-300 p-3 text-sm min-h-[100px]"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        readOnly={!editing}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && editing) {
            e.preventDefault();
            handleSave();
          }
        }}
      />
      {hint && <p className="text-sm font-bold text-slate-600">{hint}</p>}
    </div>
  );
}
