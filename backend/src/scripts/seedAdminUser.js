import { initDatabase, initSchema } from '../db/database.js';
import { ensureAdminUser } from '../services/authService.js';

async function main() {
  await initDatabase();
  await initSchema();
  const user = await ensureAdminUser();
  console.log(`Admin ready: ${user.email} (${user.role})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
