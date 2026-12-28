// Prepares the separate test database, then runs the tests against it.
import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import pg from 'pg';

const { DATABASE_URL, TEST_DATABASE_URL } = process.env;
if (!TEST_DATABASE_URL || TEST_DATABASE_URL === DATABASE_URL) {
  console.error('Set TEST_DATABASE_URL to a different database. The tests empty it before they run.');
  process.exit(1);
}
const env = { ...process.env, DATABASE_URL: TEST_DATABASE_URL, NODE_ENV: 'test', CLOUDINARY_CLOUD_NAME: '' };
const migrate = spawnSync('prisma migrate deploy', { env, shell: true, encoding: 'utf8' });
if (migrate.status) {
  console.error(migrate.stdout, migrate.stderr);
  process.exit(1);
}
const client = new pg.Client({ connectionString: TEST_DATABASE_URL });
await client.connect();
await client.query('TRUNCATE "User", "Shop", "Farm", "ItemShare", "Purchase", "PurchaseItem", "Payment", "History", "Setting", "Notice", "AdminLog", "HelpRequest", "UsageDay" CASCADE');
await client.end();
process.exit(spawnSync(process.execPath, ['--test', 'test/accounts.test.js', 'test/records.test.js', 'test/farms.test.js', 'test/admin.test.js', 'test/help.test.js', 'test/team.test.js', 'test/access.test.js'], { env, stdio: 'inherit' }).status ?? 1);
