import { useEffect, useState } from 'react';
import { ExternalLink, Link2, Save, Globe } from 'lucide-react';
import clsx from 'clsx';
import {
  hasEtapeLink,
  resolveEtapeLien,
  ETAPE_LINK_LABELS,
} from '../constants/etapes';

const ETape_THEMES = {
  ANNONCE_FT: {
    gradient: 'from-sky-500 to-blue-600',
    headerBg: 'bg-gradient-to-r from-sky-50 to-blue-50',
    border: 'border-sky-200',
    iconBg: 'bg-sky-500',
    ring: 'focus:ring-sky-400/30 focus:border-sky-400',
    openBtn: 'bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 shadow-sky-500/30',
    saveBtn: 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 shadow-emerald-500/25',
  },
  AT_DEPOSEE: {
    gradient: 'from-violet-500 to-indigo-600',
    headerBg: 'bg-gradient-to-r from-violet-50 to-indigo-50',
    border: 'border-violet-200',
    iconBg: 'bg-violet-600',
    ring: 'focus:ring-violet-400/30 focus:border-violet-400',
    openBtn: 'bg-gradient-to-r from-violet-500 to-indigo-600 hover:from-violet-400 hover:to-indigo-500 shadow-violet-500/30',
    saveBtn: 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 shadow-emerald-500/25',
  },
};

const DEFAULT_THEME = ETape_THEMES.ANNONCE_FT;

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
  const theme = ETape_THEMES[etape] || DEFAULT_THEME;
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
    <div
      className={clsx(
        'overflow-hidden rounded-2xl border-2 bg-white shadow-md',
        theme.border
      )}
    >
      {/* En-tête coloré */}
      <div className={clsx('flex items-center gap-3 px-4 py-3', theme.headerBg)}>
        <div
          className={clsx(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-md',
            theme.iconBg
          )}
        >
          <Globe className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-1.5 text-sm font-black text-slate-800">
            <Link2 className="h-3.5 w-3.5 text-slate-500" />
            {label}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {hasCustomLien ? 'Lien personnalisé pour ce dossier' : 'Lien par défaut — modifiable ci-dessous'}
          </p>
        </div>
      </div>

      {/* Corps */}
      <div className="space-y-3 p-4">
        <div className="relative">
          <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center">
            <Link2 className="h-4 w-4 text-slate-400" />
          </div>
          <input
            type="url"
            className={clsx(
              'w-full rounded-xl border-2 border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm font-medium text-slate-800',
              'placeholder:text-slate-400 transition-all duration-200 focus:bg-white focus:outline-none focus:ring-4',
              theme.ring
            )}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://…"
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleOpen}
            className={clsx(
              'inline-flex flex-1 min-w-[140px] items-center justify-center gap-2 rounded-xl px-5 py-3',
              'text-sm font-black text-white shadow-lg transition-all duration-200 active:scale-[0.98]',
              theme.openBtn
            )}
          >
            <ExternalLink className="h-4 w-4" />
            Ouvrir le lien
          </button>
          <button
            type="button"
            onClick={handleSave}
            className={clsx(
              'inline-flex flex-1 min-w-[140px] items-center justify-center gap-2 rounded-xl px-5 py-3',
              'text-sm font-black text-white shadow-lg transition-all duration-200 active:scale-[0.98]',
              theme.saveBtn
            )}
          >
            <Save className="h-4 w-4" />
            Enregistrer
          </button>
        </div>
      </div>
    </div>
  );
}
