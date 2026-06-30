import {
  validateEmployeeProfile,
  validateTitulaireProfileUpdate,
  isPlaceholder,
} from '../validators/employeeValidator.js';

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

const validProfile = {
  prenom: 'Nabil',
  nom: 'Aatout',
  poste: 'Chef de chantier',
  nationalite: 'Marocaine',
  email: 'nabil.aatout@example.com',
  departmentId: 'DEPT_BTP',
  dossierStatus: 'EN_COURS',
  dateNaissance: '1990-05-15',
  hireDate: '2025-02-24',
};

function main() {
  console.log('Employee validator tests\n');

  if (isPlaceholder('')) ok('isPlaceholder empty');
  else fail('isPlaceholder empty', '');

  if (isPlaceholder('INCONNU') && isPlaceholder('—')) ok('isPlaceholder INCONNU and dash');
  else fail('isPlaceholder', '');

  const good = validateEmployeeProfile(validProfile);
  if (good.ok) ok('valid full profile');
  else fail('valid profile', good.errors);

  const demarcheNoPhone = validateEmployeeProfile(validProfile);
  if (demarcheNoPhone.ok) ok('demarche without telephone');
  else fail('demarche without telephone', demarcheNoPhone.errors);

  const empty = validateEmployeeProfile({});
  if (!empty.ok && empty.errors.length >= 5) ok('empty profile rejected');
  else fail('empty profile', empty.errors);

  const placeholders = validateEmployeeProfile({
    ...validProfile,
    prenom: 'INCONNU',
    nom: '—',
  });
  if (!placeholders.ok) ok('placeholders rejected');
  else fail('placeholders', 'should fail');

  const badEmail = validateEmployeeProfile({
    ...validProfile,
    email: 'not-an-email',
  });
  if (!badEmail.ok) ok('invalid email rejected');
  else fail('invalid email', 'should fail');

  const noDates = validateEmployeeProfile({
    ...validProfile,
    dateNaissance: '',
    hireDate: null,
  });
  if (!noDates.ok) ok('missing dates rejected');
  else fail('missing dates', 'should fail');

  const titulaire = validateTitulaireProfileUpdate({
    prenom: 'Paul',
    nom: 'Martin',
    poste: 'Ouvrier',
    nationalite: 'Française',
    email: 'paul.martin@example.com',
    telephone: '0612345678',
    departmentId: 'DEPT_BTP',
    dossierStatus: 'EN_COURS',
    hireDate: '2024-01-01',
  });
  if (titulaire.ok) ok('titulaire update without dateNaissance');
  else fail('titulaire update', titulaire.errors);

  const titulaireNoPhone = validateTitulaireProfileUpdate({
    ...validProfile,
    dateNaissance: undefined,
    telephone: '',
  });
  if (!titulaireNoPhone.ok) ok('titulaire without telephone rejected');
  else fail('titulaire without telephone', 'should fail');

  console.log(`\nRésultat: ${passed} OK, ${failed} FAIL`);
  process.exit(failed > 0 ? 1 : 0);
}

main();
