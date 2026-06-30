import { initDatabase, initSchema, query } from '../db/database.js';
import { provisionTitulairePortalAccount } from '../services/authService.js';

async function main() {
  await initDatabase();
  await initSchema();

  const { rows } = await query(`
    SELECT e.id
    FROM employees e
    INNER JOIN titulaires t ON t.employee_id = e.id
    LEFT JOIN app_users u ON u.employee_id = e.id AND u.role = 'TITULAIRE'
    WHERE u.id IS NULL
    ORDER BY e.id
  `);

  if (rows.length === 0) {
    console.log('Aucun titulaire sans compte portail.');
    return;
  }

  let created = 0;
  for (const row of rows) {
    const result = await provisionTitulairePortalAccount(row.id);
    if (result.error) {
      console.warn(`Employé ${row.id}: ${result.error}`);
      continue;
    }
    created += 1;
    console.log(`Employé ${row.id} — compte ${result.email} — mot de passe temporaire: ${result.temporaryPassword}`);
  }

  console.log(`Terminé: ${created}/${rows.length} compte(s) créé(s).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
