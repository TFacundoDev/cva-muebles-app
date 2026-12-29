import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ModelAdminDto } from '@cva/shared';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { inject } from 'vitest';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { BACKUP_TABLES, restoreBackup, RestoreError, unpackBackup } from '../../src/infrastructure/backup/backup.js';
import {
  call,
  createGalleryPost,
  createProduct,
  jpegImage,
  newCustomer,
  OWNER,
  uploadFile,
} from '../support/client.js';

type Snapshot = Record<string, unknown[]>;

const connectionString = inject('databaseUrl');
const db = new pg.Client({ connectionString });
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function tableNames(): Promise<string[]> {
  const { rows } = await db.query<{ name: string }>(
    `SELECT tablename AS name FROM pg_tables
     WHERE schemaname = 'public' AND tablename <> '_prisma_migrations' ORDER BY tablename`,
  );
  return rows.map((row) => row.name);
}

/** Every row of every table, as the database itself prints it, in a stable order. */
async function snapshot(): Promise<Snapshot> {
  const result: Snapshot = {};
  for (const name of await tableNames()) {
    const { rows } = await db.query(`SELECT to_jsonb(t) AS row FROM "${name}" t ORDER BY to_jsonb(t)::text`);
    result[name] = rows.map(({ row }) => row);
  }
  return result;
}

async function emptyTables(): Promise<void> {
  const names = (await tableNames()).map((name) => `"${name}"`);
  await db.query(`TRUNCATE ${names.join(', ')} CASCADE`);
}

/** At least one row in every table, with the values that are easy to lose: decimals, arrays, nulls and dates. */
async function seedEveryTable(): Promise<void> {
  const product = await createProduct({ price: 123456.78, woods: ['Algarrobo', 'Pino'], widthCm: 120 });
  const images = `/admin/products/${product.id}/images`;
  const imageKey = await uploadFile(`${images}/upload-url`, OWNER, await jpegImage(), 'image/jpeg');
  await call<unknown>('POST', images, { token: OWNER, body: { key: imageKey } });

  const model = `/admin/products/${product.id}/model`;
  const glb = await readFile(new URL('../fixtures/sillon.glb', import.meta.url));
  const modelKey = await uploadFile(`${model}/upload-url`, OWNER, glb, 'model/gltf-binary');
  await call<unknown>('POST', model, { token: OWNER, body: { source: 'upload', key: modelKey } });
  // Processing runs in the background: the rows must be still before comparing them.
  await vi.waitFor(
    async () => expect((await call<ModelAdminDto>('GET', model, { token: OWNER })).data.status).toBe('ready'),
    { timeout: 30_000, interval: 250 },
  );

  const customer = newCustomer();
  await call<unknown>('PUT', `/me/favorites/${product.id}`, { token: customer.token });
  const post = await createGalleryPost(customer.token, product.id);
  await call<void>('PATCH', `/admin/gallery/${post.id}`, { token: OWNER, body: { status: 'approved' } });
  await createGalleryPost(customer.token, product.id);
  await call<unknown>('PATCH', '/admin/settings', { token: OWNER, body: { city: 'Corrientes Capital' } });
}

describe('Backup y restauración', () => {
  let file: string;
  let before: Snapshot;

  beforeAll(async () => {
    await db.connect();
    await seedEveryTable();
    const backup = await call<{ file: string }>('POST', '/admin/backup', { token: OWNER });
    expect(backup.status).toBe(200);
    file = backup.data.file;
    before = await snapshot();
  });

  afterAll(async () => {
    await db.end();
    await prisma.$disconnect();
  });

  const readBackup = async () => unpackBackup(await readFile(join(inject('storageDir'), 'storage-backups', file)));

  it('el archivo queda en la carpeta privada y trae todas las tablas con datos', async () => {
    const { dump, missing } = await readBackup();

    expect(file).toMatch(/^backups\/cva-.*\.json\.gz$/);
    expect(missing).toEqual([]);
    expect(Object.keys(before)).toHaveLength(Object.keys(BACKUP_TABLES).length);
    for (const table of Object.values(BACKUP_TABLES)) expect(dump.tables[table]?.length).toBeGreaterThan(0);
  });

  it('el backup no se puede descargar por la dirección pública de archivos', async () => {
    expect((await call('GET', `/files/${file}`)).status).toBe(404);
  });

  it('sin forzar no restaura sobre una base con datos y no cambia nada', async () => {
    const { dump } = await readBackup();

    await expect(restoreBackup(prisma, dump, { force: false })).rejects.toThrow(RestoreError);
    expect(await snapshot()).toEqual(before);
  });

  it('restaura en una base vacía exactamente las mismas filas', async () => {
    const { dump } = await readBackup();
    await emptyTables();
    expect(Object.values(await snapshot()).flat()).toEqual([]);

    await restoreBackup(prisma, dump, { force: false });

    expect(await snapshot()).toEqual(before);
  });

  it('forzando reemplaza los datos actuales por los del backup', async () => {
    const { dump } = await readBackup();
    const extra = await createProduct();

    await restoreBackup(prisma, dump, { force: true });

    expect(await snapshot()).toEqual(before);
    expect((await call('GET', `/products/${extra.slug}`)).status).toBe(404);
  });
});
