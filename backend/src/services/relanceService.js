import {
  slugEtape,
  buildObjectKey,
  defaultEmployeeFolder,
  employeeFolderPrefix,
} from './storage/objectKeys.js';
import { getStorage } from './storage/storageProvider.js';

async function resolveEmployeeFolder(emp) {
  const storage = getStorage();
  const prefix = employeeFolderPrefix(emp.id);
  const existing = await storage.findFolderIn('dossiers', prefix);
  return existing || defaultEmployeeFolder(emp);
}

export async function creerMailRelance(emp, etape) {
  const folder = await resolveEmployeeFolder(emp);
  const key = buildObjectKey(folder, [slugEtape(etape), 'relance_AT.eml']);

  const subject = `Relance – Autorisation de travail – ${emp.prenom} ${emp.nom}`;
  const body = `Bonjour,

Je me permets de vous relancer concernant l'autorisation de travail de ${emp.prenom} ${emp.nom}.
Pourriez-vous me faire un retour sur l'avancement du dossier, s'il vous plaît ?

Merci d'avance.

Cordialement,
`;

  const content =
    `Subject: ${subject}\r\n` +
    'Content-Type: text/plain; charset=UTF-8\r\n' +
    'Content-Transfer-Encoding: 8bit\r\n' +
    '\r\n' +
    body;

  await getStorage().putText(key, content, 'message/rfc822');
  return key;
}
