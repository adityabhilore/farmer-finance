// Runs a private PostgreSQL just for Hishob in ./.pgdata (port 5544).
// It never touches any other PostgreSQL installed on this computer.
// To use your own server instead, set DATABASE_URL in backend/.env and skip this script.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, writeFileSync, unlinkSync, openSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = join(root, '.pgdata');
const envFile = join(root, 'backend', '.env');
const PORT = 5544;
const exe = process.platform === 'win32' ? '.exe' : '';

function findBin() {
  if (process.env.PG_BIN) return process.env.PG_BIN;
  const base = 'C:/Program Files/PostgreSQL';
  if (process.platform === 'win32' && existsSync(base)) {
    const versions = readdirSync(base).filter((v) => existsSync(join(base, v, 'bin', 'initdb.exe')));
    versions.sort((a, b) => Number(b) - Number(a));
    if (versions[0]) return join(base, versions[0], 'bin');
  }
  return ''; // rely on PATH
}
const bin = findBin();
const tool = (name) => (bin ? join(bin, name + exe) : name);

function run(name, args, opts = {}) {
  const r = spawnSync(tool(name), args, { stdio: 'inherit', ...opts });
  if (r.error) {
    console.error(`Could not run ${name}. Install PostgreSQL or set PG_BIN to its bin folder.`);
    process.exit(1);
  }
  return r.status;
}
const running = () => run('pg_ctl', ['status', '-D', data], { stdio: 'ignore' }) === 0;

function init() {
  if (existsSync(envFile)) {
    console.error('backend/.env already exists but .pgdata does not. Move backend/.env away, then run this again.');
    process.exit(1);
  }
  const password = randomBytes(18).toString('hex');
  const pwFile = join(root, '.pgpass-init.log');
  writeFileSync(pwFile, password);
  const status = run('initdb', ['-D', data, '-U', 'hishob', '-A', 'scram-sha-256', '-E', 'UTF8', '--locale=C', `--pwfile=${pwFile}`]);
  unlinkSync(pwFile);
  if (status) process.exit(status);
  const url = (db) => `postgresql://hishob:${password}@127.0.0.1:${PORT}/${db}`;
  writeFileSync(envFile, [
    `DATABASE_URL="${url('hishob')}"`,
    `TEST_DATABASE_URL="${url('hishob_test')}"`,
    `JWT_SECRET="${randomBytes(48).toString('hex')}"`,
    'PORT=4000',
    'CORS_ORIGINS="http://localhost:5173,http://localhost:8081"',
    'ADMIN_MOBILE="9000000000"',
    `ADMIN_PASSWORD="${randomBytes(9).toString('base64url')}"`,
    '# Leave empty to keep bill photos in backend/uploads during development',
    'CLOUDINARY_CLOUD_NAME=""',
    'CLOUDINARY_API_KEY=""',
    'CLOUDINARY_API_SECRET=""',
    '',
  ].join('\n'));
  return password;
}

const cmd = process.argv[2];
if (cmd === 'start') {
  const password = existsSync(data) ? null : init();
  if (!running()) {
    const log = openSync(join(root, '.pgdata', 'server.log'), 'a');
    const s = run('pg_ctl', ['start', '-w', '-D', data, '-o', `-p ${PORT} -h 127.0.0.1`], { stdio: ['ignore', log, log] });
    if (s) process.exit(s);
  }
  if (password) {
    for (const db of ['hishob', 'hishob_test']) {
      run('createdb', ['-h', '127.0.0.1', '-p', String(PORT), '-U', 'hishob', db], { env: { ...process.env, PGPASSWORD: password } });
    }
  }
  console.log(`Hishob database is running on port ${PORT}.`);
} else if (cmd === 'stop') {
  if (running()) run('pg_ctl', ['stop', '-D', data, '-m', 'fast']);
  else console.log('Hishob database is not running.');
} else {
  console.log('Usage: node scripts/db.mjs start|stop');
}
