import { labelEtape } from './etapes';

export const DEADLINE_STEPS = ['AT_DEPOSEE', 'RELANCE_1', 'RELANCE_2'];
export const DEADLINE_DAYS = 10;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function isDeadlineStep(stepKey) {
  return DEADLINE_STEPS.includes(stepKey);
}

export function computeDeadlineStatus(step) {
  if (!step?.deadlineStartedAt || step.done) {
    return { started: false, isOverdue: false, daysRemaining: null, daysOverdue: null, deadlineAt: null };
  }

  const start = new Date(step.deadlineStartedAt);
  if (Number.isNaN(start.getTime())) {
    return { started: false, isOverdue: false, daysRemaining: null, daysOverdue: null, deadlineAt: null };
  }

  const deadlineAt = new Date(start.getTime() + DEADLINE_DAYS * MS_PER_DAY);
  const msRemaining = deadlineAt.getTime() - Date.now();

  if (msRemaining >= 0) {
    return {
      started: true,
      isOverdue: false,
      daysRemaining: Math.ceil(msRemaining / MS_PER_DAY),
      daysOverdue: null,
      deadlineAt: deadlineAt.toISOString(),
    };
  }

  return {
    started: true,
    isOverdue: true,
    daysRemaining: 0,
    daysOverdue: Math.ceil(-msRemaining / MS_PER_DAY),
    deadlineAt: deadlineAt.toISOString(),
  };
}

export function getEmployeeDeadlineAlert(employee) {
  if (!employee?.etapeCourante || !isDeadlineStep(employee.etapeCourante)) return null;

  const step = employee.etapes?.[employee.etapeCourante];
  if (!step) return null;

  const status = computeDeadlineStatus(step);
  if (!status.started || !status.isOverdue) return null;

  return {
    employeeId: employee.id,
    prenom: employee.prenom,
    nom: employee.nom,
    stepKey: employee.etapeCourante,
    stepLabel: labelEtape(employee.etapeCourante),
    daysOverdue: status.daysOverdue,
    deadlineAt: status.deadlineAt,
  };
}

export function listOverdueDeadlineAlerts(employees) {
  if (!Array.isArray(employees)) return [];
  return employees
    .map(getEmployeeDeadlineAlert)
    .filter(Boolean)
    .sort((a, b) => b.daysOverdue - a.daysOverdue);
}

export function isEmployeeDeadlineOverdue(employee) {
  return getEmployeeDeadlineAlert(employee) != null;
}
