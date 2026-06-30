/**
 * Tests classification de catégorie dossier par contenu (heuristique)
 */
import {
  classifyFileCategoryHeuristic,
} from '../services/fileCategoryClassifierService.js';
import { collectEmployeeFiles } from '../services/importPipelineService.js';
import fs from 'fs';
import path from 'path';
import os from 'os';

let passed = 0;
let failed = 0;

function ok(label) {
  passed += 1;
  console.log(`  OK  ${label}`);
}

function fail(label, msg) {
  failed += 1;
  console.error(`  FAIL ${label}:`, msg);
}

function main() {
  console.log('File category classifier tests\n');

  const rib = classifyFileCategoryHeuristic({
    filename: 'rib_bnp.pdf',
    ocrText: 'IBAN FR76 3000 releve identite bancaire',
    initialCategoryKey: 'DOCUMENTS_ADMINISTRATIFS',
  });
  if (rib.categoryKey === 'RIB') ok('OCR RIB → RIB');
  else fail('RIB', rib.categoryKey);

  const cni = classifyFileCategoryHeuristic({
    filename: 'scan.pdf',
    ocrText: 'carte nationale identite republique francaise',
    initialCategoryKey: 'DOCUMENTS_ADMINISTRATIFS',
  });
  if (cni.categoryKey === 'CNI') ok('OCR CNI → CNI');
  else fail('CNI', cni.categoryKey);

  const titre = classifyFileCategoryHeuristic({
    filename: 'doc.pdf',
    ocrText: 'titre de sejour autorisation prefecture valable jusqu',
    initialCategoryKey: 'DOCUMENTS_ADMINISTRATIFS',
  });
  if (titre.categoryKey === 'AUTORISATION_TRAVAIL') ok('OCR titre → AUTORISATION_TRAVAIL');
  else fail('titre', titre.categoryKey);

  const contrat = classifyFileCategoryHeuristic({
    filename: 'cdi_dupont.pdf',
    ocrText: 'contrat de travail cdi embauche poste',
    initialCategoryKey: 'CV',
  });
  if (contrat.categoryKey === 'CONTRAT') ok('mauvais dossier + OCR contrat → CONTRAT');
  else fail('contrat', contrat.categoryKey);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rh-import-'));
  try {
    fs.writeFileSync(path.join(tmp, 'rib_racine.pdf'), '%PDF');
    fs.mkdirSync(path.join(tmp, 'CONTRAT'));
    fs.writeFileSync(path.join(tmp, 'CONTRAT', 'cdi.pdf'), '%PDF');
    const collected = collectEmployeeFiles(tmp);
    if (collected.length === 2) ok('collectEmployeeFiles racine + sous-dossier');
    else fail('collect', collected.length);
    const rootFile = collected.find((f) => f.rel === 'rib_racine.pdf');
    if (rootFile?.initialCategoryKey === 'DOCUMENTS_ADMINISTRATIFS') {
      ok('fichier racine → DOCUMENTS_ADMINISTRATIFS');
    } else {
      fail('racine cat', rootFile?.initialCategoryKey);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  console.log(`\nRésultat: ${passed} OK, ${failed} FAIL`);
  process.exit(failed > 0 ? 1 : 0);
}

main();
