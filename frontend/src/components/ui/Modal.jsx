import { useEffect } from 'react';
import { X } from 'lucide-react';
import Button from './Button';

export default function Modal({ open, onClose, title, subtitle, children, footer }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-earth-800/40 backdrop-blur-sm"
        onClick={onClose}
        aria-label="Fermer"
      />
      <div className="relative w-full max-w-md rounded-2xl bg-white shadow-xl border border-warm-200 p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            {title && <h3 className="text-lg font-bold text-earth-800">{title}</h3>}
            {subtitle && <p className="text-sm text-earth-600 mt-1">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-earth-600 hover:bg-warm-100 focus-ring"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div>{children}</div>
        {footer}
      </div>
    </div>
  );
}

export function ModalFooter({ onCancel, onSubmit, submitLabel = 'Enregistrer', loading, formId }) {
  return (
    <div className="flex gap-2 justify-end pt-2">
      <Button type="button" variant="secondary" size="sm" onClick={onCancel}>
        Annuler
      </Button>
      <Button
        type="submit"
        form={formId}
        size="sm"
        disabled={loading}
        onClick={formId ? undefined : onSubmit}
      >
        {submitLabel}
      </Button>
    </div>
  );
}
