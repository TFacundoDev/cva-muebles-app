import { CACHE_TAGS, DEFAULT_SETTINGS, type MeDto } from '@cva/shared';
import { StoreService } from '../store.module.js';

const owner: MeDto = { id: 'u-1', email: 'd@test', displayName: 'Dueño', avatarUrl: null, role: 'owner' };

function setup(stored: Record<string, string> = {}) {
  const rows = { ...stored };
  const repository = {
    all: vi.fn(async () => ({ ...rows })),
    saveMany: vi.fn(async (values: Record<string, string>) => void Object.assign(rows, values)),
  };
  const webCache = { revalidate: vi.fn() };
  const media = {
    readUrl: vi.fn(async (key: string) => `https://cdn.test/${key}`),
    ingestImage: vi.fn().mockResolvedValue('store/nuevo.webp'),
    removeFile: vi.fn().mockResolvedValue(undefined),
  };
  return {
    service: new StoreService(repository as never, webCache as never, media as never),
    repository,
    webCache,
    media,
  };
}

describe('StoreService', () => {
  it('sin logo cargado devuelve los valores por defecto y logoUrl nulo', async () => {
    await expect(setup().service.get()).resolves.toEqual({ ...DEFAULT_SETTINGS, logoUrl: null });
  });

  it('cambia el logo sin recortarlo, borra el anterior y actualiza la tienda', async () => {
    const { service, media, webCache } = setup({ logoPath: 'store/viejo.webp' });

    const settings = await service.setLogo(owner, { key: 'uploads/u-1/logo.png' });

    expect(media.ingestImage).toHaveBeenCalledWith(owner, 'uploads/u-1/logo.png', 'store', { maxSide: 512 });
    expect(settings.logoUrl).toBe('https://cdn.test/store/nuevo.webp');
    expect(media.removeFile).toHaveBeenCalledWith('store/viejo.webp');
    expect(webCache.revalidate).toHaveBeenCalledWith(CACHE_TAGS.settings);
  });

  it('si no se puede guardar, borra el archivo nuevo y deja el logo anterior', async () => {
    const { service, repository, media } = setup({ logoPath: 'store/viejo.webp' });
    repository.saveMany.mockRejectedValue(new Error('base caída'));

    await expect(service.setLogo(owner, { key: 'uploads/u-1/logo.png' })).rejects.toThrow('base caída');

    expect(media.removeFile.mock.calls).toEqual([['store/nuevo.webp']]);
  });

  it('quitar el logo vuelve a la marca por defecto y borra el archivo', async () => {
    const { service, media } = setup({ logoPath: 'store/viejo.webp' });

    await expect(service.removeLogo()).resolves.toMatchObject({ logoUrl: null });

    expect(media.removeFile).toHaveBeenCalledWith('store/viejo.webp');
  });
});
