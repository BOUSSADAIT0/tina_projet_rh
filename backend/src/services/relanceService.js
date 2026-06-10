import fs from 'fs';
import path from 'path';
import { dossierEtape } from './storageService.js';

export function creerMailRelance(emp, etape) {
  const dir = dossierEtape(emp, etape);
  const eml = path.join(dir, 'relance_AT.eml');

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

  fs.writeFileSync(eml, content, 'utf8');
  return eml;
}
