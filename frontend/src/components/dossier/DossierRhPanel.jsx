import { useCallback, useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import clsx from 'clsx';
import Card, { CardHeader } from '../ui/Card';
import Badge from '../ui/Badge';
import CategoryFileList from './CategoryFileList';
import {
  fetchDossierRh,
  fetchDossierRhCategories,
  updateDossierRhStatus,
} from '../../api';
import {
  DOSSIER_GROUP_ORDER,
  getGroupStyles,
  getCategoryStyles,
} from '../../constants/dossierRhStyles';

const STATUS_OPTIONS = [
  { value: 'EN_COURS', label: 'En cours' },
  { value: 'COMPLET', label: 'Complet' },
  { value: 'SORTI', label: 'Sorti' },
];

export default function DossierRhPanel({
  employeeId, readOnly = false, canDelete = false, canEditStatus = true,
}) {
  const [meta, setMeta] = useState(null);
  const [dossier, setDossier] = useState(null);
  const [openGroups, setOpenGroups] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async ({ background = false } = {}) => {
    if (!employeeId) return;
    if (!background) setLoading(true);
    try {
      const [categories, data] = await Promise.all([
        fetchDossierRhCategories(),
        fetchDossierRh(employeeId),
      ]);
      setMeta(categories);
      setDossier(data);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [employeeId]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleGroup = (groupKey) => {
    setOpenGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
  };

  const handleStatusChange = async (e) => {
    await updateDossierRhStatus(employeeId, e.target.value);
    await load({ background: true });
  };

  if (!employeeId) return null;
  if (loading && !dossier) return <div className="text-sm text-earth-600 p-4">Chargement dossier RH…</div>;
  if (error) return <div className="text-sm text-red-600 p-4">{error}</div>;

  const groups = meta?.groups || {};
  const categories = dossier?.categories || [];
  const byGroup = {};
  for (const cat of categories) {
    if (!byGroup[cat.group]) byGroup[cat.group] = [];
    byGroup[cat.group].push(cat);
  }

  return (
    <Card className="mt-4">
      <CardHeader
        title="Dossier RH A3S"
        subtitle="Archives multi-fichiers par catégorie"
        action={!readOnly && canEditStatus ? (
          <select
            value={dossier?.dossierStatus || 'EN_COURS'}
            onChange={handleStatusChange}
            className="text-sm rounded-lg border border-earth-200 px-2 py-1 bg-white"
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        ) : (
          <span className="text-sm text-earth-600">{dossier?.dossierStatus || 'EN_COURS'}</span>
        )}
      />

      <div className="space-y-3 p-4 pt-0">
        {DOSSIER_GROUP_ORDER.filter((groupKey) => byGroup[groupKey]?.length).map((groupKey) => {
          const cats = byGroup[groupKey];
          const groupStyle = getGroupStyles(groupKey);
          const open = openGroups[groupKey] !== false;
          return (
            <div
              key={groupKey}
              className={clsx('border rounded-xl overflow-hidden', groupStyle.container)}
            >
              <button
                type="button"
                className={clsx(
                  'w-full flex items-center justify-between px-4 py-3 text-left transition-colors',
                  groupStyle.header,
                )}
                onClick={() => toggleGroup(groupKey)}
              >
                <span className="font-semibold flex items-center gap-2">
                  <span className={clsx('w-2 h-2 rounded-full shrink-0', groupStyle.dot)} />
                  {groups[groupKey] || groupKey}
                </span>
                <ChevronDown className={clsx('w-4 h-4 transition shrink-0', open && 'rotate-180')} />
              </button>
              {open && (
                <div className={clsx('p-2 space-y-1', groupStyle.body)}>
                  {cats.map((cat) => (
                    <div
                      key={cat.key}
                      className={clsx('mx-0 my-1 rounded-lg px-3 py-3', getCategoryStyles(cat.key, groupKey))}
                    >
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        <span className="font-medium text-earth-800">{cat.label}</span>
                        <Badge status={cat.files?.length ? 'VALIDE' : 'MANQUANT'}>
                          {cat.files?.length || 0} fichier{(cat.files?.length || 0) > 1 ? 's' : ''}
                        </Badge>
                        {cat.hasExpiryAlert && (
                          <Badge status="A_RENOUVELER">Alerte expiry</Badge>
                        )}
                      </div>
                      <CategoryFileList
                        employeeId={employeeId}
                        categoryKey={cat.key}
                        files={cat.files || []}
                        onChange={() => load({ background: true })}
                        disabled={readOnly}
                        canDelete={canDelete}
                        canMove={!readOnly}
                        allCategories={categories}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
