import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDatabase, initSchema } from '../db/database.js';
import { upsertEmployeeFromLegacy } from '../services/employeeService.js';
import {
  DATA_DIR,
  DOSSIERS_DIR,
  parseMetaProperties,
  chargerCommentaireEtapeFichier,
  findLegacyDossierById,
} from '../services/storageService.js';
import { ETAPE_KEYS, createEmptyEtapes } from '../constants/etapes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LEGACY_DATA_DIRS = [
  path.resolve(__dirname, '../../data'),
  path.resolve(__dirname, '../../../rh-ui/data'),
  path.resolve(__dirname, '../../../data'),
];

function findLegacyEmployeesCsv() {
  for (const base of LEGACY_DATA_DIRS) {
    const csv = path.join(base, 'employees.csv');
    if (fs.existsSync(csv)) return csv;
  }
  return null;
}

function countDossierFolders(dir) {
  if (!fs.existsSync(dir)) return 0;
  return fs.readdirSync(dir).filter((d) => d.startsWith('DOSSIER_')).length;
}

function findLegacyDossiersDir() {
  let best = null;
  let bestCount = 0;
  for (const base of LEGACY_DATA_DIRS) {
    const dir = path.join(base, 'dossiers');
    const count = countDossierFolders(dir);
    if (count > bestCount) {
      best = dir;
      bestCount = count;
    }
  }
  return best || DOSSIERS_DIR;
}

function parseCsvEmployees(csvPath) {
  const lines = fs.readFileSync(csvPath, 'utf8').split('\n');
  const employees = [];

  for (const line of lines) {
    if (!line.trim() || line.startsWith('#')) continue;
    const p = line.split(';');
    if (p.length < 7) continue;

    const id = Number(p[0]);
    if (!id) continue;

    employees.push({
      id,
      nom: p[1] || 'INCONNU',
      prenom: p[2] || 'INCONNU',
      poste: p[3] || '—',
      nationalite: p[4] || '—',
      dateNaissance: p[5]?.trim() || null,
      etapeCourante: p[6]?.trim() || 'DOSSIER_OUVERT',
    });
  }
  return employees;
}

function loadMetaForEmployee(id, dossiersDir) {
  const prefix = `DOSSIER_${String(id).padStart(4, '0')}_`;
  const folder = fs.existsSync(dossiersDir)
    ? fs.readdirSync(dossiersDir).find((d) => d.startsWith(prefix))
    : null;

  if (!folder) return null;

  const base = path.join(dossiersDir, folder);
  const metaPath = path.join(base, 'meta.properties');
  return parseMetaProperties(metaPath);
}

function buildEtapesFromMeta(meta, empStub, dossiersDir) {
  const etapes = createEmptyEtapes();

  for (const key of ETAPE_KEYS) {
    if (!meta) continue;
    const done = meta[`etape.${key}.done`] === 'true';
    const commentaire = meta[`etape.${key}.commentaire`] || '';
    const doneAt = meta[`etape.${key}.doneAt`] || null;

    let com = commentaire;
    if (!com) {
      com = chargerCommentaireEtapeFichier(empStub, key);
    }

    etapes[key] = {
      done,
      doneAt: doneAt || null,
      commentaire: com || '',
    };
  }

  return etapes;
}

async function main() {
  await initDatabase();
  await initSchema();

  const csvPath = findLegacyEmployeesCsv();
  const dossiersDir = findLegacyDossiersDir();
  let employees = [];

  if (csvPath) {
    console.log(`Import CSV: ${csvPath}`);
    employees = parseCsvEmployees(csvPath);
  } else if (fs.existsSync(dossiersDir)) {
    console.log(`Pas de CSV — scan des dossiers: ${dossiersDir}`);
    const folders = fs.readdirSync(dossiersDir).filter((d) => d.startsWith('DOSSIER_'));
    for (const folder of folders) {
      const m = folder.match(/^DOSSIER_(\d+)_/);
      if (!m) continue;
      employees.push({
        id: Number(m[1]),
        nom: 'INCONNU',
        prenom: 'INCONNU',
        poste: '—',
        nationalite: '—',
        dateNaissance: null,
        etapeCourante: 'DOSSIER_OUVERT',
      });
    }
  } else {
    console.log('Aucune donnée legacy trouvée.');
    process.exit(0);
  }

  let created = 0;
  let updated = 0;

  for (const base of employees) {
    const meta = loadMetaForEmployee(base.id, dossiersDir);
    const empStub = { id: base.id, prenom: base.prenom, nom: base.nom };

    if (meta?.['etape.courante']) {
      base.etapeCourante = meta['etape.courante'];
    }

    const etapes = buildEtapesFromMeta(meta, empStub, dossiersDir);

    const result = await upsertEmployeeFromLegacy({
      ...base,
      etapes,
    });

    if (result.action === 'created') created++;
    else updated++;

    const legacyFolder = findLegacyDossierById(base.id);
    if (legacyFolder && legacyFolder !== path.join(DOSSIERS_DIR, path.basename(legacyFolder))) {
      console.log(`  Dossier legacy conservé: ${legacyFolder}`);
    }
  }

  console.log(`Import terminé: ${created} créé(s), ${updated} mis à jour.`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
