import { Logger } from '@nestjs/common';
import { CACHE_TAGS, type MeDto } from '@cva/shared';
import { AccountRepository } from '../account.repository.js';
import { AccountService } from '../account.service.js';

type Row = Record<string, unknown>;

// Fake DB: enough to verify which rows survive account deletion.
function fakeDatabase() {
  const tables: Record<string, Row[]> = {
    profile: [
      { userId: 'u-1', avatarPath: 'avatars/u-1/a.webp' },
      { userId: 'u-2', avatarPath: 'avatars/u-2/b.webp' },
    ],
    favorite: [{ userId: 'u-1' }, { userId: 'u-2' }],
    galleryPost: [
      { userId: 'u-1', imagePath: 'gallery/1.webp' },
      { userId: 'u-1', imagePath: 'gallery/2.webp' },
      { userId: 'u-2', imagePath: 'gallery/3.webp' },
    ],
    product: [{ id: 'p-1' }],
  };
  const matches = (where: Row) => (row: Row) => Object.entries(where).every(([k, v]) => row[k] === v);
  const delegate = (name: string) => ({
    findUnique: async ({ where }: { where: Row }) => tables[name].find(matches(where)) ?? null,
    findMany: async ({ where }: { where: Row }) => tables[name].filter(matches(where)),
    deleteMany: async ({ where }: { where: Row }) => {
      tables[name] = tables[name].filter((row) => !matches(where)(row));
    },
  });
  const tx = Object.fromEntries(Object.keys(tables).map((name) => [name, delegate(name)]));
  const prisma = { $transaction: vi.fn((run: (client: typeof tx) => unknown) => run(tx)) };
  return { tables, prisma };
}

function setup() {
  const { tables, prisma } = fakeDatabase();
  const files: Record<string, string[]> = {
    'avatars/u-1/': ['avatars/u-1/a.webp', 'avatars/u-1/viejo.webp'],
    'uploads/u-1/': ['uploads/u-1/sin-terminar.jpg'],
  };
  const storage = {
    list: vi.fn(async (prefix: string) => files[prefix] ?? []),
    remove: vi.fn(async (_key: string) => undefined),
  };
  const users = { forget: vi.fn() };
  const webCache = { revalidate: vi.fn() };
  const service = new AccountService(
    new AccountRepository(prisma as never),
    storage as never,
    users as never,
    webCache as never,
  );
  const removed = () => storage.remove.mock.calls.map(([key]) => key).sort();
  return { service, tables, prisma, storage, users, webCache, removed };
}

const user: MeDto = { id: 'u-1', email: 'a@test', displayName: 'Ana', avatarUrl: null, role: 'customer' };

describe('AccountService', () => {
  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('borra todas las filas de la persona en una transacción y deja las ajenas', async () => {
    const { service, tables, prisma } = setup();
    await service.deleteAccount(user);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tables.profile.map((r) => r.userId)).toEqual(['u-2']);
    expect(tables.favorite.map((r) => r.userId)).toEqual(['u-2']);
    expect(tables.galleryPost.map((r) => r.userId)).toEqual(['u-2']);
  });

  it('aunque sea el dueño, no toca los productos', async () => {
    const { service, tables } = setup();
    await service.deleteAccount({ ...user, role: 'owner' });
    expect(tables.profile.map((r) => r.userId)).toEqual(['u-2']);
    expect(tables.product).toEqual([{ id: 'p-1' }]);
  });

  it('borra fotos, avatar y subidas pendientes, y solo las propias', async () => {
    const { service, removed } = setup();
    await service.deleteAccount(user);
    expect(removed()).toEqual([
      'avatars/u-1/a.webp',
      'avatars/u-1/viejo.webp',
      'gallery/1.webp',
      'gallery/2.webp',
      'private/gallery/1.webp',
      'private/gallery/2.webp',
      'uploads/u-1/sin-terminar.jpg',
    ]);
  });

  it('si la ruta leída es la privada, borra también la copia pública de una aprobación simultánea', async () => {
    const { service, tables, removed } = setup();
    tables.galleryPost = [{ userId: 'u-1', imagePath: 'private/gallery/9.webp' }];
    await service.deleteAccount(user);
    expect(removed()).toEqual(expect.arrayContaining(['gallery/9.webp', 'private/gallery/9.webp']));
  });

  it('olvida el perfil en memoria y regenera la galería', async () => {
    const { service, users, webCache } = setup();
    await service.deleteAccount(user);
    expect(users.forget).toHaveBeenCalledWith('u-1');
    expect(webCache.revalidate).toHaveBeenCalledWith(CACHE_TAGS.gallery);
  });

  it('si falla el almacenamiento, la baja sigue y queda anotado', async () => {
    const { service, storage, tables } = setup();
    storage.list.mockRejectedValue(new Error('sin red'));
    storage.remove.mockRejectedValueOnce(new Error('sin permiso'));
    await expect(service.deleteAccount(user)).resolves.toBeUndefined();
    // Attempted all removals even though the first one failed.
    expect(storage.remove).toHaveBeenCalledTimes(5);
    expect(Logger.prototype.warn).toHaveBeenCalledWith(expect.stringContaining('sin permiso'));
    expect(tables.profile.map((r) => r.userId)).toEqual(['u-2']);
  });

  it('si la base falla, no borra ningún archivo', async () => {
    const { service, prisma, storage } = setup();
    prisma.$transaction.mockRejectedValueOnce(new Error('base caída'));
    await expect(service.deleteAccount(user)).rejects.toThrow('base caída');
    expect(storage.remove).not.toHaveBeenCalled();
  });
});
