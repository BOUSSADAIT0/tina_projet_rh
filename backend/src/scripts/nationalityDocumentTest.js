import assert from 'node:assert/strict';
import { isFrenchNationality } from '../utils/nationality.js';
import { isDossierCategoryVisible, getDossierCategoriesForEmployee } from '../constants/dossierCategories.js';
import { computeDocumentStatus, STATUS } from '../constants/documents.js';

function ok(label) {
  console.log(`OK ${label}`);
}

assert.equal(isFrenchNationality('Française'), true);
assert.equal(isFrenchNationality('francaise'), true);
assert.equal(isFrenchNationality('Marocaine'), false);
ok('isFrenchNationality');

const marocainCats = getDossierCategoriesForEmployee('Marocaine').map((c) => c.key);
assert.ok(marocainCats.includes('AUTORISATION_TRAVAIL'));
assert.ok(marocainCats.includes('PASSEPORT'));
assert.ok(!marocainCats.includes('CNI'));
ok('dossier categories non-French');

const frenchCats = getDossierCategoriesForEmployee('Française').map((c) => c.key);
assert.ok(!frenchCats.includes('AUTORISATION_TRAVAIL'));
assert.ok(frenchCats.includes('PASSEPORT'));
assert.ok(frenchCats.includes('CNI'));
ok('dossier categories French');

const adminMaroc = getDossierCategoriesForEmployee('Marocaine').filter((c) => c.group === 'admin');
assert.ok(adminMaroc.some((c) => c.key === 'AUTORISATION_TRAVAIL' && c.label === 'Titre de séjour'));
assert.ok(adminMaroc.some((c) => c.key === 'PASSEPORT'));
ok('admin group placement');

const titreIgnored = computeDocumentStatus({ key: 'TITRE_SEJOUR', fichier: null }, { nationalite: 'Française' });
assert.equal(titreIgnored.ignored, true);
const cniIgnored = computeDocumentStatus({ key: 'CNI', fichier: null }, { nationalite: 'Marocaine' });
assert.equal(cniIgnored.ignored, true);
const passeportRequired = computeDocumentStatus({ key: 'PASSEPORT', fichier: null }, { nationalite: 'Marocaine' });
assert.equal(passeportRequired.ignored, false);
assert.equal(passeportRequired.status, STATUS.MANQUANT);
ok('document status by nationality');

console.log('nationalityDocumentTest: all passed');
