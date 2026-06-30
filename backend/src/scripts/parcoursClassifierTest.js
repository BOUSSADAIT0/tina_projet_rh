/**
 * Tests classification parcours titulaire / démarche
 */
import {
  classifyParcoursFromFiles,
  detectTypePieceIdentiteFromFiles,
} from '../services/parcoursClassifierService.js';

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
  console.log('Parcours classifier tests\n');

  const titulaire = classifyParcoursFromFiles([
    { categoryKey: 'CONTRAT', filename: 'cdi.pdf' },
    { categoryKey: 'AUTORISATION_TRAVAIL', filename: 'titre.pdf' },
  ]);
  if (titulaire.parcours === 'titulaire') ok('contrat + autorisation → titulaire');
  else fail('titulaire', titulaire.parcours);

  const titulaireCni = classifyParcoursFromFiles([
    { categoryKey: 'CONTRAT', filename: 'cdi.pdf' },
    { categoryKey: 'CNI', filename: 'cni.pdf' },
  ]);
  if (titulaireCni.parcours === 'titulaire' && titulaireCni.typePieceIdentite === 'CNI') {
    ok('contrat + CNI → titulaire');
  } else {
    fail('titulaire CNI', `${titulaireCni.parcours} / ${titulaireCni.typePieceIdentite}`);
  }

  const titulairePass = classifyParcoursFromFiles([
    { categoryKey: 'CONTRAT', filename: 'cdi.pdf' },
    { categoryKey: 'PASSEPORT', filename: 'passeport.pdf' },
  ]);
  if (titulairePass.parcours === 'titulaire' && titulairePass.typePieceIdentite === 'PASSEPORT') {
    ok('contrat + passeport → titulaire');
  } else {
    fail('titulaire passeport', `${titulairePass.parcours} / ${titulairePass.typePieceIdentite}`);
  }

  const demarche = classifyParcoursFromFiles([
    { categoryKey: 'CONTRAT', filename: 'cdi.pdf' },
    { categoryKey: 'CV', filename: 'cv.pdf' },
  ]);
  if (demarche.parcours === 'demarche') ok('contrat seul → démarche');
  else fail('demarche contrat seul', demarche.parcours);

  const demarche2 = classifyParcoursFromFiles([
    { categoryKey: 'CV', filename: 'cv.pdf' },
  ]);
  if (demarche2.parcours === 'demarche') ok('sans contrat → démarche');
  else fail('demarche sans contrat', demarche2.parcours);

  const adminCni = detectTypePieceIdentiteFromFiles([
    { categoryKey: 'DOCUMENTS_ADMINISTRATIFS', filename: 'carte_identite.pdf' },
  ]);
  if (adminCni === 'CNI') ok('documents admin CNI → type CNI');
  else fail('admin CNI type', adminCni);

  console.log(`\nRésultat: ${passed} OK, ${failed} FAIL`);
  process.exit(failed > 0 ? 1 : 0);
}

main();
