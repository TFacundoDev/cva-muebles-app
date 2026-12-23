// Carga un backup (los .json.gz que guarda la API) en la base de DATABASE_URL.
// Uso: pnpm db:restore <archivo.json.gz>            (solo si la base está vacía)
//      pnpm db:restore <archivo.json.gz> --force    (borra lo que haya y restaura)
//
// La base tiene que tener las tablas creadas (pnpm db:migrate).
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { loadEnv } from '../src/config/app-config.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { RestoreError, restoreBackup, unpackBackup } from '../src/infrastructure/backup/backup.js';

const USAGE = 'Uso: pnpm db:restore <archivo.json.gz> [--force]';

function readArgs(): { file: string; force: boolean } {
  // pnpm pasa el "--" tal cual cuando se escribe "pnpm db:restore -- archivo".
  const args = process.argv.slice(2).filter((arg) => arg !== '--');
  const files = args.filter((arg) => !arg.startsWith('--'));
  const unknown = args.find((arg) => arg.startsWith('--') && arg !== '--force');
  if (unknown) throw new RestoreError(`Opción desconocida: ${unknown}\n${USAGE}`);
  if (files.length !== 1) throw new RestoreError(USAGE);
  return { file: files[0], force: args.includes('--force') };
}

async function readBackupFile(file: string): Promise<Buffer> {
  // pnpm corre esto parado en apps/api. INIT_CWD deja las rutas relativas a la raíz del repositorio.
  const path = resolve(process.env.INIT_CWD ?? process.cwd(), file);
  try {
    return await readFile(path);
  } catch {
    throw new RestoreError(`No se pudo leer el archivo: ${path}`);
  }
}

/**
 * Servidor y base, sin credenciales. Lo resuelve pg, que es quien se va a conectar.
 * En el pooler de Supabase todos los proyectos comparten servidor y nombre de base:
 * lo único que los distingue es el identificador que va en el usuario (postgres.<proyecto>).
 */
function describeTarget(connectionString: string): string {
  const { host, port, database, user } = new pg.Client({ connectionString });
  const project = host.endsWith('.pooler.supabase.com') ? user?.split('.')[1] : undefined;
  return `${host}:${port}/${database}${project ? ` (proyecto ${project})` : ''}`;
}

async function main(): Promise<void> {
  const { file, force } = readArgs();
  const { dump, missing } = await unpackBackup(await readBackupFile(file));

  const env = loadEnv();
  console.log(`Backup del ${dump.createdAt}`);
  console.log(`Destino:   ${describeTarget(env.DATABASE_URL)}${force ? ' (--force: se borra lo que tenga)' : ''}`);
  for (const table of missing) {
    console.warn(`Aviso: el backup no tiene la tabla "${table}" (es de una versión anterior). Queda vacía.`);
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({
      connectionString: env.DATABASE_URL,
      ssl: env.DATABASE_SSL ? { rejectUnauthorized: false } : undefined,
    }),
  });
  try {
    const restored = await restoreBackup(prisma, dump, { force });
    for (const [table, count] of Object.entries(restored)) console.log(`  ✓ ${table}: ${count}`);
    console.log('Listo: base restaurada.');
    console.log('Ojo: el backup no incluye los archivos. Un mueble que se había borrado del panel vuelve sin sus fotos ni su modelo 3D.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: Error) => {
  if (error instanceof RestoreError) {
    console.error(error.message);
  } else {
    // Los errores de Prisma traen un volcado largo con datos: el motivo es la última línea.
    const reason = error.name.startsWith('PrismaClient') ? error.message.trim().split('\n').at(-1) : error.message;
    console.error(`No se pudo restaurar, no se guardó ningún cambio: ${reason}`);
  }
  process.exit(1);
});
