import { BadRequestException, ConflictException, Logger, NotFoundException } from '@nestjs/common';
import { MAX_PENDING_GALLERY_POSTS, type MeDto } from '@cva/shared';
import { MediaService } from '../media/media.service.js';
import { GalleryRepository, GalleryService } from './gallery.service.js';

// Las capas se prueban solas: al service se le pasan dobles de su repository
// y de los services de otros módulos.
function setup(overrides: { published?: boolean; pending?: number } = {}) {
  const repository = {
    count: vi.fn().mockResolvedValue(overrides.pending ?? 0),
    create: vi.fn().mockImplementation(async (data) => ({
      id: 'post-1',
      ...data,
      status: 'pending',
      createdAt: new Date('2026-11-15T12:00:00Z'),
      moderatedAt: null,
    })),
    findById: vi.fn().mockResolvedValue({ id: 'post-1', userId: 'u1', imagePath: 'gallery/a.webp' }),
    setStatus: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue({ id: 'post-1', imagePath: 'gallery/a.webp' }),
    findPage: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
  };
  const media = {
    ingestImage: vi.fn().mockResolvedValue('private/gallery/a.webp'),
    readUrl: vi.fn(async (key: string) =>
      key.startsWith('private/') ? `https://firmado.test/${key}?sig=x` : `https://cdn.test/${key}`,
    ),
    copyImage: vi.fn().mockResolvedValue(undefined),
    removeFile: vi.fn().mockResolvedValue(undefined),
    removePublicFile: vi.fn().mockResolvedValue(undefined),
  };
  const products = {
    isPublished: vi.fn().mockResolvedValue(overrides.published ?? true),
    refs: vi
      .fn()
      .mockResolvedValue(new Map([['p1', { id: 'p1', name: 'Sillón', slug: 'sillon', categorySlug: 'living' }]])),
  };
  const users = {
    findByIds: vi
      .fn()
      .mockResolvedValue(
        new Map([['u1', { displayName: 'María Gómez', email: 'm@test', avatarUrl: 'https://cdn.test/avatars/u1/a.webp' }]]),
      ),
  };
  const webCache = { revalidate: vi.fn() };
  const service = new GalleryService(
    repository as never,
    media as never,
    products as never,
    users as never,
    webCache as never,
  );
  return { service, repository, media, webCache };
}

const user: MeDto = { id: 'u1', email: 'm@test', displayName: 'María Gómez', avatarUrl: null, role: 'customer' };
const input = { key: 'uploads/u1/foto.jpg', productId: 'p1', caption: '', consent: true as const };

describe('GalleryService', () => {
  it('una foto nueva queda pendiente y muestra solo el primer nombre', async () => {
    const { service, webCache } = setup();
    const post = await service.create(user, input);
    expect(post.status).toBe('pending');
    expect(post.authorName).toBe('María');
    expect(post.authorAvatarUrl).toBe('https://cdn.test/avatars/u1/a.webp');
    expect(post.imageUrl).toBe('https://firmado.test/private/gallery/a.webp?sig=x');
    // Todavía no hay nada público que regenerar.
    expect(webCache.revalidate).not.toHaveBeenCalled();
  });

  it('la foto nueva se procesa hacia el almacenamiento privado', async () => {
    const { service, media, repository } = setup();
    await service.create(user, input);
    expect(media.ingestImage).toHaveBeenCalledWith(user, input.key, 'private/gallery');
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ imagePath: 'private/gallery/a.webp' }));
  });

  it('si no se puede guardar la foto nueva, borra el archivo', async () => {
    const { service, media, repository } = setup();
    repository.create.mockRejectedValue(new Error('base caída'));
    await expect(service.create(user, input)).rejects.toThrow('base caída');
    expect(media.removeFile).toHaveBeenCalledWith('private/gallery/a.webp');
  });

  it('no acepta fotos de un mueble que no está publicado', async () => {
    const { service, media } = setup({ published: false });
    await expect(service.create(user, input)).rejects.toThrow(BadRequestException);
    expect(media.ingestImage).not.toHaveBeenCalled();
  });

  it('frena el spam: hay un tope de fotos pendientes por persona', async () => {
    const { service, media } = setup({ pending: MAX_PENDING_GALLERY_POSTS });
    await expect(service.create(user, input)).rejects.toThrow(/esperando revisión/);
    expect(media.ingestImage).not.toHaveBeenCalled();
  });

  it('al aprobar le avisa a la web que regenere la galería', async () => {
    const { service, repository, webCache } = setup();
    await service.moderate('post-1', { status: 'approved' });
    expect(repository.setStatus).toHaveBeenCalledWith('post-1', 'approved', expect.anything(), 'gallery/a.webp');
    expect(webCache.revalidate).toHaveBeenCalledWith('gallery');
  });

  const row = (imagePath: string, status = 'pending') => ({
    id: 'post-1',
    userId: 'u1',
    productId: 'p1',
    imagePath,
    status,
    caption: '',
    createdAt: new Date('2026-11-15T12:00:00Z'),
    moderatedAt: null,
  });

  it('al aprobar copia al público, guarda la ruta nueva y borra el original, en ese orden', async () => {
    const { service, repository, media } = setup();
    repository.findById.mockResolvedValue(row('private/gallery/a.webp'));
    await service.moderate('post-1', { status: 'approved' });
    expect(media.copyImage).toHaveBeenCalledWith('private/gallery/a.webp', 'gallery/a.webp');
    expect(repository.setStatus).toHaveBeenCalledWith(
      'post-1',
      'approved',
      expect.objectContaining({ imagePath: 'private/gallery/a.webp' }),
      'gallery/a.webp',
    );
    expect(media.removeFile).toHaveBeenCalledExactlyOnceWith('private/gallery/a.webp');
    const order = [media.copyImage, repository.setStatus, media.removeFile].map((f) => f.mock.invocationCallOrder[0]);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('rechazar una foto pendiente la deja donde está', async () => {
    const { service, repository, media } = setup();
    repository.findById.mockResolvedValue(row('private/gallery/a.webp'));
    await service.moderate('post-1', { status: 'rejected' });
    expect(repository.setStatus).toHaveBeenCalledWith(
      'post-1',
      'rejected',
      expect.anything(),
      'private/gallery/a.webp',
    );
    expect(media.copyImage).not.toHaveBeenCalled();
    expect(media.removeFile).not.toHaveBeenCalled();
  });

  it.each(['hidden', 'rejected'] as const)('si deja de estar publicada (%s) vuelve al privado', async (status) => {
    const { service, repository, media } = setup();
    repository.findById.mockResolvedValue(row('gallery/a.webp', 'approved'));
    await service.moderate('post-1', { status });
    expect(media.copyImage).toHaveBeenCalledWith('gallery/a.webp', 'private/gallery/a.webp');
    expect(media.removePublicFile).toHaveBeenCalledExactlyOnceWith('gallery/a.webp');
  });

  it('si la copia falla, no toca la base ni borra nada', async () => {
    const { service, repository, media, webCache } = setup();
    repository.findById.mockResolvedValue(row('private/gallery/a.webp'));
    media.copyImage.mockRejectedValue(new Error('sin red'));
    await expect(service.moderate('post-1', { status: 'approved' })).rejects.toThrow('sin red');
    expect(repository.setStatus).not.toHaveBeenCalled();
    expect(media.removeFile).not.toHaveBeenCalled();
    expect(webCache.revalidate).not.toHaveBeenCalled();
  });

  it('si la base falla después de copiar, borra la copia y deja el original', async () => {
    const { service, repository, media } = setup();
    repository.findById.mockResolvedValue(row('private/gallery/a.webp'));
    repository.setStatus.mockRejectedValue(new Error('base caída'));
    await expect(service.moderate('post-1', { status: 'approved' })).rejects.toThrow('base caída');
    expect(media.removeFile).toHaveBeenCalledExactlyOnceWith('gallery/a.webp');
  });

  it('si otro pedido ya la aprobó, no borra la copia que quedó en uso', async () => {
    const { service, repository, media } = setup();
    repository.findById
      .mockResolvedValueOnce(row('private/gallery/a.webp'))
      .mockResolvedValueOnce(row('gallery/a.webp', 'approved'));
    repository.setStatus.mockRejectedValue(new Error('no encontrada'));
    await expect(service.moderate('post-1', { status: 'approved' })).rejects.toThrow();
    expect(media.removeFile).not.toHaveBeenCalled();
  });

  // Repository real sobre una base de mentira que respeta el `where` condicional.
  // El pedido perdedor no escribe hasta que termine el ganador.
  function setupRace(initial: ReturnType<typeof row>, loser: string, winnerDone: Promise<unknown>) {
    let current: Record<string, unknown> = { ...initial };
    const prisma = {
      galleryPost: {
        findUnique: async () => ({ ...current }),
        update: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
          if (data.status === loser) await winnerDone;
          const matches = Object.entries(where).every(([k, v]) => v === undefined || current[k] === v);
          if (!matches) throw Object.assign(new Error('No record found'), { code: 'P2025' });
          current = { ...current, ...data };
          return current;
        },
      },
    };
    const files = new Set([initial.imagePath]);
    const remove = async (key: string) => void files.delete(key);
    const media = {
      copyImage: async (_from: string, to: string) => void files.add(to),
      removeFile: remove,
      removePublicFile: remove,
    };
    const service = new GalleryService(
      new GalleryRepository(prisma as never),
      media as never,
      {} as never,
      {} as never,
      { revalidate: vi.fn() } as never,
    );
    return { service, files, state: () => current };
  }

  it.each([
    ['approved', 'rejected', 'gallery/a.webp'],
    ['rejected', 'approved', 'private/gallery/a.webp'],
  ] as const)('si %s le gana a %s, el segundo recibe 409 y nada queda cruzado', async (first, second, path) => {
    let release!: () => void;
    const winnerDone = new Promise<void>((resolve) => (release = resolve));
    const { service, files, state } = setupRace(row('private/gallery/a.webp'), second, winnerDone);
    // Los dos leen la fila antes de que cualquiera la cambie.
    const winner = service.moderate('post-1', { status: first });
    const loser = service.moderate('post-1', { status: second });
    void winner.finally(release);
    const results = await Promise.allSettled([winner, loser]);
    expect(results[0].status).toBe('fulfilled');
    expect(results[1]).toMatchObject({ status: 'rejected', reason: expect.any(ConflictException) });
    expect(state()).toMatchObject({ status: first, imagePath: path });
    expect([...files]).toEqual([path]);
  });

  it('si no se puede revisar la fila tras un fallo, conserva la copia', async () => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const { service, repository, media } = setup();
    repository.findById
      .mockResolvedValueOnce(row('private/gallery/a.webp'))
      .mockRejectedValueOnce(new Error('sin conexión'));
    repository.setStatus.mockRejectedValue(new Error('base caída'));
    await expect(service.moderate('post-1', { status: 'approved' })).rejects.toThrow('base caída');
    expect(media.removeFile).not.toHaveBeenCalled();
    expect(Logger.prototype.warn).toHaveBeenCalledWith(expect.stringContaining('gallery/a.webp'));
    vi.restoreAllMocks();
  });

  it('si la fila ya no existe tras un fallo, borra la copia', async () => {
    const { service, repository, media } = setup();
    repository.findById.mockResolvedValueOnce(row('private/gallery/a.webp')).mockResolvedValueOnce(null);
    repository.setStatus.mockRejectedValue(new Error('base caída'));
    await expect(service.moderate('post-1', { status: 'approved' })).rejects.toThrow('base caída');
    expect(media.removeFile).toHaveBeenCalledExactlyOnceWith('gallery/a.webp');
  });

  // MediaService real, para ver qué errores llegan al moderador.
  function setupStorage(initial: ReturnType<typeof row>) {
    const repository = {
      findById: vi.fn().mockResolvedValue(initial),
      setStatus: vi.fn().mockResolvedValue(undefined),
    };
    const storage = { copy: vi.fn().mockResolvedValue(undefined), remove: vi.fn().mockResolvedValue(undefined) };
    const webCache = { revalidate: vi.fn() };
    const media = new MediaService({} as never, storage as never, {} as never);
    const service = new GalleryService(
      repository as never,
      media,
      {} as never,
      {} as never,
      webCache as never,
    );
    return { service, repository, storage, webCache };
  }

  it.each(['hidden', 'rejected'] as const)(
    'si no se puede borrar la copia pública al pasar a %s, avisa, y el reintento la borra',
    async (status) => {
      vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      const { service, repository, storage, webCache } = setupStorage(row('gallery/a.webp', 'approved'));
      storage.remove.mockRejectedValueOnce(new Error('sin red'));
      await expect(service.moderate('post-1', { status })).rejects.toMatchObject({
        status: 503,
        message: expect.stringContaining('sitio público'),
      });
      expect(repository.setStatus).toHaveBeenCalledWith('post-1', status, expect.anything(), 'private/gallery/a.webp');
      expect(webCache.revalidate).toHaveBeenCalledWith('gallery');

      repository.findById.mockResolvedValue(row('private/gallery/a.webp', status));
      storage.remove.mockClear();
      await service.moderate('post-1', { status });
      expect(storage.remove).toHaveBeenCalledExactlyOnceWith('gallery/a.webp');
      vi.restoreAllMocks();
    },
  );

  it('si no se puede borrar el original privado al aprobar, solo lo anota', async () => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const { service, storage } = setupStorage(row('private/gallery/a.webp'));
    storage.remove.mockRejectedValue(new Error('sin red'));
    await expect(service.moderate('post-1', { status: 'approved' })).resolves.toBeUndefined();
    expect(Logger.prototype.warn).toHaveBeenCalledWith(expect.stringContaining('private/gallery/a.webp'));
    vi.restoreAllMocks();
  });

  it('el panel y la cuenta ven las privadas con enlace firmado', async () => {
    const { service, repository } = setup();
    repository.findPage.mockResolvedValue({ rows: [row('private/gallery/a.webp')], total: 1 });
    const signed = 'https://firmado.test/private/gallery/a.webp?sig=x';
    expect((await service.listMine(user))[0].imageUrl).toBe(signed);
    expect(repository.findPage).toHaveBeenLastCalledWith({ userId: 'u1' }, 1, 50);
    expect((await service.adminList({ status: 'pending', page: 1, pageSize: 20 })).items[0].imageUrl).toBe(signed);
  });

  it('la galería pública solo pide aprobadas y nunca rutas privadas', async () => {
    const { service, repository } = setup();
    await service.listApproved({ page: 1, pageSize: 12 });
    expect(repository.findPage).toHaveBeenCalledWith(
      { status: 'approved', NOT: { imagePath: { startsWith: 'private/' } } },
      1,
      12,
    );
  });

  it('borra el archivo desde la ruta de la fila borrada, aunque haya cambiado de lugar', async () => {
    const { service, repository, media } = setup();
    repository.findById.mockResolvedValue(row('private/gallery/a.webp'));
    repository.delete.mockResolvedValue(row('gallery/a.webp', 'approved'));
    await service.delete('post-1');
    expect(media.removeFile).toHaveBeenCalledWith('gallery/a.webp');
  });

  it('borrar una foto oculta también saca una copia pública que haya quedado', async () => {
    const { service, repository, media } = setup();
    repository.findById.mockResolvedValue(row('private/gallery/a.webp', 'hidden'));
    repository.delete.mockResolvedValue(row('private/gallery/a.webp', 'hidden'));
    await service.delete('post-1');
    expect(media.removeFile).toHaveBeenCalledWith('private/gallery/a.webp');
    expect(media.removeFile).toHaveBeenCalledWith('gallery/a.webp');
  });

  it('al borrar una foto también borra el archivo', async () => {
    const { service, media } = setup();
    await service.delete('post-1');
    expect(media.removeFile).toHaveBeenCalledWith('gallery/a.webp');
  });

  it.each(['pending', 'approved', 'rejected', 'hidden'])(
    'quien la subió puede borrar su foto en estado %s, con archivo y todo',
    async (status) => {
      const { service, repository, media, webCache } = setup();
      repository.findById.mockResolvedValue({ id: 'post-1', userId: 'u1', imagePath: 'gallery/a.webp', status });
      await service.deleteOwn(user, 'post-1');
      expect(repository.delete).toHaveBeenCalledWith('post-1');
      expect(media.removeFile).toHaveBeenCalledWith('gallery/a.webp');
      expect(webCache.revalidate).toHaveBeenCalledWith('gallery');
    },
  );

  it.each(['customer', 'owner'] as const)(
    'otra persona (%s) no puede borrar una foto ajena por la ruta de autor',
    async (role) => {
      const { service, repository, media } = setup();
      await expect(service.deleteOwn({ ...user, id: 'u2', role }, 'post-1')).rejects.toThrow(NotFoundException);
      expect(repository.delete).not.toHaveBeenCalled();
      expect(media.removeFile).not.toHaveBeenCalled();
    },
  );

  it('borrar una foto que no existe da 404', async () => {
    const { service, repository } = setup();
    repository.findById.mockResolvedValue(null);
    await expect(service.deleteOwn(user, 'nada')).rejects.toThrow(NotFoundException);
  });
});
