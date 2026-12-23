import { promisify } from 'node:util';
import { gunzip, gzip } from 'node:zlib';
import { z } from 'zod';
import { Prisma, type PrismaClient } from '../../generated/prisma/client.js';

const gzipAsync = promisify(gzip);
const gunzipAsync = promisify(gunzip);

/**
 * Única lista de tablas del backup: la usan la exportación y la restauración.
 * Modelo de Prisma -> nombre de la tabla dentro del archivo.
 *
 * El orden importa: cada tabla va después de las que referencia, porque así se
 * insertan (y al revés se vacían). Si se agrega un modelo al esquema y no está
 * acá, no compila y falla backup.spec.ts.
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

// Postgres acepta un máximo de parámetros por consulta: se inserta de a tandas.
const ROWS_PER_INSERT = 500;
// Por defecto Prisma corta la transacción a los 5 segundos: contra una base remota no alcanza.
const TRANSACTION_TIMEOUT_MS = 10 * 60 * 1000;

export interface BackupDump {
  createdAt: string;
  tables: Partial<Record<TableName, Row[]>>;
}

/** Error esperable, con un mensaje para mostrar tal cual (sin stack trace). */
export class RestoreError extends Error {}

/** Lo que se usa de cada tabla de Prisma. Los tipos reales no se pueden recorrer en un bucle. */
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
 * Lee todas las tablas en una misma "foto" de la base (RepeatableRead). Sin eso,
 * algo creado en el medio podría quedar apuntando a una fila que no está en el
 * archivo, y ese backup no se podría restaurar.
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

/** Abre un archivo de backup y valida su forma. `missing`: tablas que ese backup todavía no tenía. */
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

  // Ignorar una tabla desconocida sería perder datos sin avisar.
  const known = new Set<string>(Object.values(BACKUP_TABLES));
  const unknown = Object.keys(tables).filter((table) => !known.has(table));
  if (unknown.length) {
    throw new RestoreError(
      `El backup tiene tablas que esta versión del código no conoce: ${unknown.join(', ')}. Actualizá el repositorio y probá de nuevo.`,
    );
  }
  // Con --force, un archivo sin filas solo serviría para borrar la base.
  if (Object.values(tables).every((rows) => rows.length === 0)) {
    throw new RestoreError('El backup está vacío: no hay nada para restaurar.');
  }
  return {
    dump: { createdAt, tables },
    missing: Object.values(BACKUP_TABLES).filter((table) => !tables[table]),
  };
}

/**
 * Carga el backup en una sola transacción: entra todo o no cambia nada.
 *
 * Las filas van como salieron del JSON: Prisma convierte las fechas ISO y los
 * decimales (guardados como texto) según el esquema. Como `updatedAt` viene con
 * valor, @updatedAt no lo pisa.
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
