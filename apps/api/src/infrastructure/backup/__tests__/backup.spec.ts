import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Prisma } from '../../../generated/prisma/client.js';
import { BACKUP_TABLES, exportBackup, packBackup, restoreBackup, unpackBackup } from '../backup.js';

const MODELS = Object.keys(BACKUP_TABLES) as Prisma.ModelName[];

/** Prisma test double: stores rows in memory and records write order. */
function fakePrisma(initial: Partial<Record<Prisma.ModelName, unknown[]>> = {}) {
  const log: string[] = [];
  const inserted: Record<string, unknown[]> = {};
  const tables = Object.fromEntries(
    MODELS.map((model) => {
      const rows = initial[model] ?? [];
      return [
        `${model[0].toLowerCase()}${model.slice(1)}`,
        {
          findMany: async () => rows,
          count: async () => rows.length,
          deleteMany: async () => log.push(`borra ${model}`),
          createMany: async ({ data }: { data: unknown[] }) => {
            log.push(`inserta ${model}`);
            inserted[model] = [...(inserted[model] ?? []), ...data];
          },
        },
      ];
    }),
  );
  const prisma = {
    ...tables,
    $transaction: vi.fn(async (work: unknown) =>
      typeof work === 'function' ? work(tables) : Promise.all(work as Promise<unknown>[]),
    ),
  };
  return { prisma: prisma as never, log, inserted, $transaction: prisma.$transaction };
}

const file = (content: unknown) => gzipSync(JSON.stringify(content));
const createdAt = '2026-12-20T06:00:00.000Z';

describe('tablas del backup', () => {
  // If this fails, a model was added to the schema: add it to BACKUP_TABLES.
  it('cubre todos los modelos de Prisma', () => {
    expect([...MODELS].sort()).toEqual(Object.values(Prisma.ModelName).sort());
  });

  it('cada tabla va después de las que referencia', () => {
    const schema = readFileSync(new URL('../../../../prisma/schema.prisma', import.meta.url), 'utf8');
    let references = 0;
    for (const [, model, body] of schema.matchAll(/^model (\w+) \{(.*?)^\}/gms)) {
      for (const [, target] of body.matchAll(/^\s+\w+\s+(\w+)\??\s+@relation\(.*fields:/gm)) {
        references++;
        expect(MODELS.indexOf(target as Prisma.ModelName), `${model} referencia a ${target}`).toBeLessThan(
          MODELS.indexOf(model as Prisma.ModelName),
        );
      }
    }
    expect(references).toBeGreaterThan(0);
  });
});

describe('exportBackup', () => {
  it('exporta todas las tablas, favoritos incluidos, desde una misma foto de la base', async () => {
    const favorite = { userId: 'u1', productId: 'p1', createdAt: new Date(createdAt) };
    const { prisma, $transaction } = fakePrisma({ Favorite: [favorite] });
    const dump = await exportBackup(prisma);
    expect(Object.keys(dump.tables).sort()).toEqual(Object.values(BACKUP_TABLES).sort());
    expect(dump.tables.favorites).toEqual([favorite]);
    expect($transaction).toHaveBeenCalledWith(expect.anything(), { isolationLevel: 'RepeatableRead' });
  });
});

describe('unpackBackup', () => {
  it('lee lo que escribe packBackup, con fechas y decimales como texto exacto', async () => {
    const packed = await packBackup({
      createdAt,
      tables: { products: [{ id: 'p1', price: new Prisma.Decimal('1234567890.10'), updatedAt: new Date(createdAt) }] },
    });
    const { dump } = await unpackBackup(packed);
    expect(dump.tables.products).toEqual([{ id: 'p1', price: '1234567890.1', updatedAt: createdAt }]);
  });

  it('acepta un backup viejo e informa qué tablas le faltan', async () => {
    const { favorites: _, ...old } = Object.fromEntries(Object.values(BACKUP_TABLES).map((t) => [t, [{ id: 'x' }]]));
    const { missing } = await unpackBackup(file({ createdAt, tables: old }));
    expect(missing).toEqual(['favorites']);
  });

  it.each([
    ['no es gzip', Buffer.from('hola'), /no es un backup/],
    ['está cortado', file({ createdAt, tables: {} }).subarray(0, 20), /no es un backup/],
    ['es otro JSON', file({ hola: 1 }), /no es un backup/],
    ['no tiene filas', file({ createdAt, tables: {} }), /vacío/],
    ['trae una tabla desconocida', file({ createdAt, tables: { pedidos: [{ id: 1 }] } }), /no conoce: pedidos/],
  ])('rechaza un archivo que %s', async (_, content, message) => {
    await expect(unpackBackup(content)).rejects.toThrow(message);
  });
});

describe('restoreBackup', () => {
  const dump = {
    createdAt,
    tables: {
      categories: [{ id: 'c1' }],
      products: [{ id: 'p1', updatedAt: '2020-01-01T00:00:00.000Z' }],
      favorites: [{ userId: 'u1', productId: 'p1' }],
    },
  };

  it('inserta en orden y sin tocar updatedAt', async () => {
    const { prisma, log, inserted } = fakePrisma();
    const restored = await restoreBackup(prisma, dump, { force: false });
    expect(log).toEqual(['inserta Category', 'inserta Product', 'inserta Favorite']);
    expect(inserted.Product).toEqual(dump.tables.products);
    expect(restored).toMatchObject({ categories: 1, products: 1, favorites: 1, settings: 0 });
  });

  it('se niega si cualquier tabla tiene datos, y no escribe nada', async () => {
    const { prisma, log } = fakePrisma({ Setting: [{ key: 'hours' }] });
    await expect(restoreBackup(prisma, dump, { force: false })).rejects.toThrow(/ya tiene datos: settings \(1\)/);
    expect(log).toEqual([]);
  });

  it('con force vacía primero todas las tablas, en orden inverso', async () => {
    const { prisma, log } = fakePrisma({ Setting: [{ key: 'hours' }] });
    await restoreBackup(prisma, dump, { force: true });
    expect(log.slice(0, MODELS.length)).toEqual([...MODELS].reverse().map((model) => `borra ${model}`));
    expect(log.slice(MODELS.length)).toEqual(['inserta Category', 'inserta Product', 'inserta Favorite']);
  });

  it('parte las tablas grandes en varias tandas sin perder filas', async () => {
    const { prisma, log, inserted } = fakePrisma();
    const settings = Array.from({ length: 1201 }, (_, i) => ({ key: `k${i}`, value: '' }));
    await restoreBackup(prisma, { createdAt, tables: { settings } }, { force: false });
    expect(log).toHaveLength(3);
    expect(inserted.Setting).toEqual(settings);
  });
});
