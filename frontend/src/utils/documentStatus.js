import {
  STATUS,
  computeDocumentStatus,
  computeTitreSejourStatus,
} from '../constants/documents';

export function worstStatus(statuses) {
  const priority = [STATUS.EXPIRE, STATUS.A_RENOUVELER, STATUS.MANQUANT, STATUS.VALIDE];
  for (const s of priority) {
    if (statuses.includes(s)) return s;
  }
  return STATUS.VALIDE;
}

export function countDocumentAlerts(documents, permisRequis, nationalite = null) {
  let expires = 0;
  let aRenouveler = 0;
  let manquants = 0;

  for (const doc of documents || []) {
    const { status, ignored } = computeDocumentStatus(doc, { permisRequis, nationalite });
    if (ignored) continue;
    if (status === STATUS.EXPIRE) expires += 1;
    else if (status === STATUS.A_RENOUVELER) aRenouveler += 1;
    else if (status === STATUS.MANQUANT) manquants += 1;
  }

  return { expires, aRenouveler, manquants };
}

export function employeeAlertLevel(titulaire, nationalite = null) {
  if (!titulaire) return STATUS.VALIDE;

  const titreStatus = computeTitreSejourStatus(titulaire.titreSejour);
  const docCounts = countDocumentAlerts(titulaire.documents, titulaire.permisRequis, nationalite);

  if (titreStatus.status === STATUS.EXPIRE || docCounts.expires > 0) return STATUS.EXPIRE;
  if (titreStatus.status === STATUS.A_RENOUVELER || docCounts.aRenouveler > 0) return STATUS.A_RENOUVELER;
  if (titreStatus.status === STATUS.MANQUANT || docCounts.manquants > 0) return STATUS.MANQUANT;
  return STATUS.VALIDE;
}

export { computeDocumentStatus, computeTitreSejourStatus };
