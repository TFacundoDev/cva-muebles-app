import { promisify } from 'node:util';
import { gunzip, gzip } from 'node:zlib';
import { z } from 'zod';
import { Prisma, type PrismaClient } from '../../generated/prisma/client.js';

const gzipAsync = promisify(gzip);
const gunzipAsync = promisify(gunzip);

/**
 * Single source of truth for backup tables, used by both export and restore.
 * Prisma model -> table key inside the archive.
 *
 * Order matters: each table comes after the ones it references, since rows are
 * inserted in order (and deleted in reverse). Adding a model to the schema
 * without listing it here breaks compilation and fails backup.spec.ts.
 */
export const BACKUP_TABLES = {
  Category: 'categories',
  Profile: 'profiles',
  Setting: 'settings',
  Product: 'products',
  ProductImage: 'productImages',
  Model3d: 'models3d',
  GalleryPost: 'galleryPosts',
  Favorite: 'favorites',
} as const satisfies Record<Prisma.ModelName, string>;

type TableName = (typeof BACKUP_TABLES)[Prisma.ModelName];
type Row = Record<string, unknown>;

const TABLES = Object.entries(BACKUP_TABLES) as [Prisma.ModelName, TableName][];

// Postgres limits parameters per query, so rows are inserted in batches.
const ROWS_PER_INSERT = 500;
// Prisma's default 5s transaction timeout is too short for a remote database.
const TRANSACTION_TIMEOUT_MS = 10 * 60 * 1000;

export interface BackupDump {
  createdAt: string;
  tables: Partial<Record<TableName, Row[]>>;
}

/** Expected operational error whose message is shown as-is (without a stack trace). */
export class RestoreError extends Error {}

/** Common delegate subset used per Prisma table; real model types cannot be iterated in a loop. */
interface TableDelegate {
  findMany(): Prisma.PrismaPromise<Row[]>;
  count(): Prisma.PrismaPromise<number>;
  createMany(args: { data: Row[] }): Prisma.PrismaPromise<Prisma.BatchPayload>;
  deleteMany(): Prisma.PrismaPromise<Prisma.BatchPayload>;
}

function delegate(db: PrismaClient | Prisma.TransactionClient, model: Prisma.ModelName): TableDelegate {
  const property = `${model[0].toLowerCase()}${model.slice(1)}` as Uncapitalize<Prisma.ModelName>;
  return db[property] as unknown as TableDelegate;
}

/**
 * Reads all tables from a single database snapshot (RepeatableRead). Otherwise,
 * a record created mid-export could reference a row missing from the dump,
 * making the backup unrestorable.
 */
export async function exportBackup(prisma: PrismaClient): Promise<BackupDump> {
  const rows = await prisma.$transaction(
    TABLES.map(([model]) => delegate(prisma, model).findMany()),
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
  return {
    createdAt: new Date().toISOString(),
    tables: Object.fromEntries(TABLES.map(([, table], index) => [table, rows[index]])),
  };
}

export function packBackup(dump: BackupDump): Promise<Buffer> {
  return gzipAsync(JSON.stringify(dump));
}

const dumpSchema = z.object({
  createdAt: z.iso.datetime(),
  tables: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
});

/** Opens a backup archive and validates its structure. `missing`: tables that did not exist yet when the backup was created. */
export async function unpackBackup(file: Buffer): Promise<{ dump: BackupDump; missing: TableName[] }> {
  let content: unknown;
  try {
    content = JSON.parse((await gunzipAsync(file)).toString('utf8'));
  } catch {
    throw new RestoreError('El archivo no es un backup: no es un .json.gz válido o está dañado.');
  }
  const parsed = dumpSchema.safeParse(content);
  if (!parsed.success) {
    throw new RestoreError('El archivo no es un backup de la tienda: no tiene la forma esperada (createdAt y tables).');
  }
  const { createdAt, tables } = parsed.data;

  // Silently ignoring an unknown table would cause unnoticed data loss.
  const known = new Set<string>(Object.values(BACKUP_TABLES));
  const unknown = Object.keys(tables).filter((table) => !known.has(table));
  if (unknown.length) {
    throw new RestoreError(
      `El backup tiene tablas que esta versión del código no conoce: ${unknown.join(', ')}. Actualizá el repositorio y probá de nuevo.`,
    );
  }
  // With --force, an empty file would only wipe the database.
  if (Object.values(tables).every((rows) => rows.length === 0)) {
    throw new RestoreError('El backup está vacío: no hay nada para restaurar.');
  }
  return {
    dump: { createdAt, tables },
    missing: Object.values(BACKUP_TABLES).filter((table) => !tables[table]),
  };
}

/**
 * Restores the backup in a single transaction: either everything succeeds or nothing changes.
 *
 * Rows are passed straight from JSON: Prisma parses ISO dates and decimals
 * (stored as strings) according to the schema. Because `updatedAt` already
 * has a value, @updatedAt does not overwrite it.
 */
export async function restoreBackup(
  prisma: PrismaClient,
  dump: BackupDump,
  options: { force: boolean },
): Promise<Record<TableName, number>> {
  return prisma.$transaction(
    async (tx) => {
      const occupied: string[] = [];
      for (const [model, table] of TABLES) {
        const count = await delegate(tx, model).count();
        if (count > 0) occupied.push(`${table} (${count})`);
      }
      if (occupied.length && !options.force) {
        throw new RestoreError(
          `La base de destino ya tiene datos: ${occupied.join(', ')}.\nUsá --force para BORRARLOS y dejar solo lo del backup.`,
        );
      }
      if (occupied.length) {
        for (const [model] of [...TABLES].reverse()) await delegate(tx, model).deleteMany();
      }

      const restored = {} as Record<TableName, number>;
      for (const [model, table] of TABLES) {
        const rows = dump.tables[table] ?? [];
        for (let start = 0; start < rows.length; start += ROWS_PER_INSERT) {
          await delegate(tx, model).createMany({ data: rows.slice(start, start + ROWS_PER_INSERT) });
        }
        restored[table] = rows.length;
      }
      return restored;
    },
    { maxWait: 15_000, timeout: TRANSACTION_TIMEOUT_MS },
  );
}
