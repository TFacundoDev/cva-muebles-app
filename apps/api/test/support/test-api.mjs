// Starts the compiled API against a disposable PostgreSQL database.
// Shared by the integration tests (Vitest) and the full-stack browser tests (Playwright).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const API_DIR = fileURLToPath(new URL('../../', import.meta.url));
const DEFAULT_DATABASE_URL = 'postgresql://postgres:postgres@127.0.0.1:5434/cva_muebles_test';

export const OWNER_EMAIL = 'dueno@cva.test';

/**
 * The suite empties every table, so it refuses any database that is not
 * local and explicitly named as a test database.
 */
export function assertTestDatabase(databaseUrl) {
  const { hostname, pathname } = new URL(databaseUrl);
  const isLocal = ['localhost', '127.0.0.1'].includes(hostname);
  if (!isLocal || !pathname.endsWith('_test')) {
    throw new Error('TEST_DATABASE_URL must point to a local database whose name ends in "_test"');
  }
}

/**
 * Every setting is listed on purpose, even the empty ones: Prisma and the API
 * read apps/api/.env for whatever is missing, and that file may point to real services.
 */
function buildEnv({ databaseUrl, port, storageDir, webUrl }) {
  const { PATH, Path, SystemRoot, TEMP, TMP, TMPDIR, HOME, USERPROFILE } = process.env;
  const system = { PATH: PATH ?? Path, SystemRoot, TEMP, TMP, TMPDIR, HOME, USERPROFILE };
  return {
    ...Object.fromEntries(Object.entries(system).filter(([, value]) => value !== undefined)),
    NODE_ENV: 'test',
    PORT: String(port),
    PUBLIC_API_URL: `http://localhost:${port}`,
    DATABASE_URL: databaseUrl,
    DIRECT_URL: databaseUrl,
    DATABASE_SSL: 'false',
    CORS_ORIGINS: '',
    WEB_URLS: webUrl ?? '',
    REVALIDATE_SECRET: webUrl ? 'secreto-e2e' : '',
    AUTH_MODE: 'dev',
    SUPABASE_URL: '',
    SUPABASE_JWT_SECRET: '',
    OWNER_EMAILS: OWNER_EMAIL,
    STORAGE_DRIVER: 'local',
    STORAGE_LOCAL_DIR: join(storageDir, 'storage'),
    UPLOAD_SIGNING_SECRET: 'test-signing-secret',
    R2_ACCOUNT_ID: '',
    R2_ACCESS_KEY_ID: '',
    R2_SECRET_ACCESS_KEY: '',
    R2_BUCKET: '',
    R2_PUBLIC_URL: '',
    R2_BACKUP_BUCKET: '',
    RUN_JOBS: 'false',
    AI_PROVIDER: 'none',
    MESHY_API_KEY: '',
  };
}

function migrate(env) {
  const prismaCli = join(API_DIR, 'node_modules/prisma/build/index.js');
  const result = spawnSync(process.execPath, [prismaCli, 'migrate', 'deploy'], { cwd: API_DIR, env, encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`Could not migrate the test database:\n${result.stdout}\n${result.stderr}`);
  }
}

async function emptyTables(databaseUrl) {
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    const { rows } = await client.query(
      `SELECT quote_ident(tablename) AS name FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`,
    );
    if (rows.length) await client.query(`TRUNCATE ${rows.map((row) => row.name).join(', ')} CASCADE`);
  } finally {
    await client.end();
  }
}

async function waitUntilHealthy(url, child, readLog) {
  for (let attempt = 0; attempt < 120; attempt++) {
    if (child.exitCode !== null) throw new Error(`The API stopped while starting:\n${readLog()}`);
    const healthy = await fetch(`${url}/health`).then((res) => res.ok, () => false);
    if (healthy) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`The API did not answer on ${url}/health:\n${readLog()}`);
}

/** Migrates and empties the test database, then starts the API. Returns its URL and a `stop` function. */
export async function startTestApi({ port, webUrl } = {}) {
  const databaseUrl = process.env.TEST_DATABASE_URL ?? DEFAULT_DATABASE_URL;
  assertTestDatabase(databaseUrl);
  const entry = join(API_DIR, 'dist/main.js');
  if (!existsSync(entry)) throw new Error('Build the API first: pnpm build:api');

  const url = `http://localhost:${port}`;
  // Otherwise the tests would silently talk to whatever is already listening there.
  if (await fetch(`${url}/health`).then(() => true, () => false)) {
    throw new Error(`Port ${port} is already in use. Stop that API first.`);
  }

  const storageDir = await mkdtemp(join(tmpdir(), 'cva-test-'));
  const env = buildEnv({ databaseUrl, port, storageDir, webUrl });
  migrate(env);
  await emptyTables(databaseUrl);

  let log = '';
  // The working directory has no .env, so no real credentials can be loaded.
  const child = spawn(process.execPath, [entry], { cwd: storageDir, env, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => (log += chunk));

  const stop = async () => {
    if (child.exitCode === null) {
      const exited = new Promise((resolve) => child.once('exit', resolve));
      child.kill();
      await exited;
    }
    await rm(storageDir, { recursive: true, force: true, maxRetries: 5 });
  };

  try {
    await waitUntilHealthy(url, child, () => log);
  } catch (error) {
    await stop();
    throw error;
  }
  return { url, databaseUrl, storageDir, stop };
}
