import { useCallback, useEffect, useState } from 'react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import {
  fetchTitulairePortalAccount,
  regenerateTitulairePortalPassword,
} from '../../api';

export default function PortalAccountCard({ employeeId, readOnly = false }) {
  const [status, setStatus] = useState(null);
  const [tempPassword, setTempPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!employeeId) return;
    try {
      const data = await fetchTitulairePortalAccount(employeeId);
      setStatus(data);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [employeeId]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleRegenerate() {
    if (!employeeId || !window.confirm('Générer un nouveau mot de passe temporaire pour le portail titulaire ?')) {
      return;
    }
    setLoading(true);
    setTempPassword('');
    setError('');
    try {
      const data = await regenerateTitulairePortalPassword(employeeId);
      setTempPassword(data.temporaryPassword || '');
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  if (!employeeId) return null;

  return (
    <Card className="border-sky-200 bg-sky-50/40">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-earth-900 text-sm">Compte portail titulaire</h3>
          <p className="text-xs text-earth-600 mt-1">
            Accès « Mon dossier » pour consulter et compléter le dossier en ligne.
          </p>
          {status && (
            <p className="text-sm text-earth-700 mt-2">
              {status.hasAccount ? (
                <>
                  <span className="font-semibold text-emerald-700">Actif</span>
                  {' — '}
                  {status.email}
                  {status.mustChangePassword && (
                    <span className="text-amber-700"> (changement mot de passe requis)</span>
                  )}
                </>
              ) : (
                <span className="font-semibold text-amber-700">Aucun compte — sera créé à l’initialisation titulaire</span>
              )}
            </p>
          )}
          {tempPassword && (
            <p className="mt-2 text-sm font-mono bg-white border border-sky-200 rounded-lg px-3 py-2 text-earth-900">
              Mot de passe temporaire : <strong>{tempPassword}</strong>
              <span className="block text-xs text-earth-500 mt-1 font-sans">
                Communiquez-le au titulaire une seule fois.
              </span>
            </p>
          )}
          {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
        </div>
        {!readOnly && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={handleRegenerate}
            disabled={loading}
          >
            {loading ? '…' : status?.hasAccount ? 'Régénérer mot de passe' : 'Créer le compte'}
          </Button>
        )}
      </div>
    </Card>
  );
}
