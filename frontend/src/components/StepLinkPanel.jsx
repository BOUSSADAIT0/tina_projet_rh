import { useEffect, useState } from 'react';
import { ExternalLink, Link2, Save, Globe } from 'lucide-react';
import Card from './ui/Card';
import Input from './ui/Input';
import Button from './ui/Button';
import {
  hasEtapeLink,
  resolveEtapeLien,
  ETAPE_LINK_LABELS,
} from '../constants/etapes';

export default function StepLinkPanel({ employee, onSaveLien, onHint }) {
  const etape = employee?.etapeCourante;
  const step = employee?.etapes?.[etape];
  const [url, setUrl] = useState('');

  useEffect(() => {
    if (!employee || !hasEtapeLink(etape)) return;
    setUrl(resolveEtapeLien(etape, step) || '');
  }, [employee?.id, etape, step?.lien]);

  if (!employee || !hasEtapeLink(etape)) return null;

  const label = ETAPE_LINK_LABELS[etape] || 'Lien externe';
  const hasCustomLien = Boolean(step?.lien?.trim());

  function handleOpen() {
    const target = url.trim();
    if (!target) {
      onHint?.('Aucun lien à ouvrir');
      return;
    }
    window.open(target, '_blank', 'noopener');
  }

  async function handleSave() {
    try {
      await onSaveLien(url.trim());
      onHint?.('Lien enregistré pour ce dossier');
    } catch (e) {
      onHint?.(e.message);
    }
  }

  return (
    <Card className="overflow-hidden !p-0 border-brand-200">
      <div className="flex items-center gap-3 px-4 py-3 bg-gradient-to-r from-brand-50 to-warm-50 border-b border-brand-100">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
          <Globe className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-earth-800">
            <Link2 className="h-3.5 w-3.5 text-earth-500" />
            {label}
          </h3>
          <p className="text-xs text-earth-600 mt-0.5">
            {hasCustomLien ? 'Lien personnalisé pour ce dossier' : 'Lien par défaut — modifiable ci-dessous'}
          </p>
        </div>
      </div>

      <div className="space-y-3 p-4">
        <Input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://…"
          className="pl-10"
          readOnly={!onSaveLien}
        />

        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            onClick={handleOpen}
            className="flex-1 min-w-[140px]"
          >
            <ExternalLink className="h-4 w-4" />
            Ouvrir le lien
          </Button>
          {onSaveLien && (
            <Button
              type="button"
              variant="success"
              onClick={handleSave}
              className="flex-1 min-w-[140px]"
            >
              <Save className="h-4 w-4" />
              Enregistrer
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
