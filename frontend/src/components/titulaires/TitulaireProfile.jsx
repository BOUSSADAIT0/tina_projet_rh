import { useEffect, useState } from 'react';
import { User } from 'lucide-react';
import { fetchTitulairePhotoObjectUrl } from '../../api';
import Card from '../ui/Card';
import Button from '../ui/Button';

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR');
}

export default function TitulaireProfile({
  employee, onEdit, onPhotoUpload, onDelete, readOnly = false, selfService = false,
}) {
  const [photoSrc, setPhotoSrc] = useState(null);

  useEffect(() => {
    if (!employee?.titulaire?.photo) {
      setPhotoSrc(null);
      return undefined;
    }

    let objectUrl = null;
    let cancelled = false;

    fetchTitulairePhotoObjectUrl(employee.id).then((url) => {
      if (cancelled) {
        if (url) URL.revokeObjectURL(url);
        return;
      }
      objectUrl = url;
      setPhotoSrc(url);
    });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [employee?.id, employee?.titulaire?.photo]);

  if (!employee?.titulaire) {
    return (
      <Card className="border-emerald-200 bg-emerald-50/50">
        <p className="text-earth-600 font-medium text-sm">Sélectionnez un titulaire</p>
      </Card>
    );
  }

  const t = employee.titulaire;

  return (
    <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50/80 to-white">
      <div className="flex flex-wrap items-start gap-4">
        <div className="relative shrink-0">
          <div className="w-20 h-20 rounded-2xl border border-warm-200 shadow-card overflow-hidden bg-warm-100 flex items-center justify-center">
            {photoSrc ? (
              <img src={photoSrc} alt="" className="w-full h-full object-cover" />
            ) : (
              <User className="w-10 h-10 text-earth-400" />
            )}
          </div>
          {!readOnly && onPhotoUpload && (
            <label className="absolute -bottom-1 -right-1 cursor-pointer rounded-lg bg-white border border-warm-200 px-2 py-0.5 text-xs font-semibold text-earth-600 hover:bg-warm-50 shadow-sm focus-ring">
              Photo
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onPhotoUpload(f);
                  e.target.value = '';
                }}
              />
            </label>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-bold text-earth-800">
              {employee.prenom} {employee.nom}
            </h2>
            {onEdit && !readOnly && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onEdit(employee)}
                className="ml-auto"
              >
                {selfService ? '✎ Mes coordonnées' : '✎ Modifier'}
              </Button>
            )}
            {onDelete && !readOnly && (
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => onDelete(employee)}
                className={onEdit ? '' : 'ml-auto'}
              >
                Supprimer
              </Button>
            )}
          </div>
          <p className="mt-2 text-sm text-earth-600">
            Nationalité : {employee.nationalite || '—'}
            {'  •  '}
            Embauche : {formatDate(t.dateEmbauche)}
            {'  •  '}
            Contrat : {t.typeContrat || '—'}
          </p>
          <p className="mt-1 text-sm text-earth-600">
            E-mail : {employee.email || '—'}
            {'  •  '}
            Téléphone : {employee.telephone || '—'}
          </p>
        </div>
      </div>
    </Card>
  );
}
