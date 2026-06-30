import { labelEtape, lastDoneOrOpen } from '../constants/etapes';
import Card from './ui/Card';
import Button from './ui/Button';
import Badge from './ui/Badge';

function formatDate(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR');
}

export default function EmployeeProfile({ employee, onEdit, onDelete }) {
  if (!employee) {
    return (
      <Card className="border-brand-200 bg-brand-50/50">
        <p className="text-earth-600 font-medium text-sm">Sélectionnez un employé</p>
      </Card>
    );
  }

  const etapeAvancement = lastDoneOrOpen(employee.etapes);

  return (
    <Card className="border-brand-200 bg-gradient-to-br from-brand-50/80 to-white">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-bold text-earth-800">
          {employee.prenom} {employee.nom}
        </h2>
        <Badge className="!bg-earth-800 !text-white !border-earth-700">
          {labelEtape(etapeAvancement)}
        </Badge>
        {onEdit && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => onEdit(employee)}
            className="ml-auto"
          >
            ✎ Modifier
          </Button>
        )}
        {onDelete && (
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
        Poste : {employee.poste || '—'}
        {'  •  '}
        Nationalité : {employee.nationalite || '—'}
        {'  •  '}
        Naissance : {formatDate(employee.dateNaissance)}
      </p>
      <p className="mt-1 text-sm text-earth-600">
        E-mail : {employee.email || '—'}
        {'  •  '}
        Téléphone : {employee.telephone || '—'}
      </p>
    </Card>
  );
}
