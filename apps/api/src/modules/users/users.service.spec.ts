import { CACHE_TAGS, type MeDto } from '@cva/shared';
import { UsersService } from './users.service.js';

function setup() {
  const repository = {
    findById: vi.fn(),
    findByIds: vi.fn(),
    list: vi.fn(),
    upsert: vi.fn(),
    updateDisplayName: vi.fn(),
    updateAvatarPath: vi.fn(),
  };
  const config = { env: { OWNER_EMAILS: ['dueno@cva.com'] } };
  const storage = {
    publicUrl: vi.fn((key: string) => `https://cdn.test/${key}`),
    remove: vi.fn().mockResolvedValue(undefined),
  };
  const media = {
    createImageUpload: vi.fn(),
    ingestImage: vi.fn(),
  };
  const webCache = {
    revalidate: vi.fn(),
  };
  const service = new UsersService(
    repository as never,
    config as never,
    storage as never,
    media as never,
    webCache as never,
  );
  return { service, repository, storage, media, webCache };
}

const baseUser: MeDto = {
  id: 'u-1',
  email: 'ana@test.com',
  displayName: 'Ana Editada',
  avatarUrl: null,
  role: 'customer',
};

describe('UsersService', () => {
  it('ensureProfile no pisa el displayName editado si el perfil ya existe y no cambió email ni rol', async () => {
    const { service, repository } = setup();
    repository.findById.mockResolvedValue({
      userId: 'u-1',
      email: 'ana@test.com',
      displayName: 'Ana Editada',
      avatarPath: 'avatars/u-1/old.webp',
      role: 'customer',
      createdAt: new Date(),
    });

    const profile = await service.ensureProfile({
      id: 'u-1',
      email: 'ana@test.com',
      name: 'Ana Google',
    });

    expect(repository.upsert).not.toHaveBeenCalled();
    expect(profile.displayName).toBe('Ana Editada');
    expect(profile.avatarUrl).toBe('https://cdn.test/avatars/u-1/old.webp');
  });

  it('updateProfile actualiza el nombre, invalida caché y revalida galería', async () => {
    const { service, repository, webCache } = setup();
    repository.findById.mockResolvedValue({
      userId: 'u-1',
      email: 'ana@test.com',
      displayName: 'Ana Original',
      avatarPath: null,
      role: 'customer',
      createdAt: new Date(),
    });
    await service.ensureProfile({ id: 'u-1', email: 'ana@test.com', name: 'Ana Original' });

    repository.updateDisplayName.mockResolvedValue({
      userId: 'u-1',
      email: 'ana@test.com',
      displayName: 'Ana Nueva',
      avatarPath: null,
      role: 'customer',
      createdAt: new Date(),
    });

    const updated = await service.updateProfile(baseUser, { displayName: 'Ana Nueva' });

    expect(repository.updateDisplayName).toHaveBeenCalledWith('u-1', 'Ana Nueva');
    expect(webCache.revalidate).toHaveBeenCalledWith(CACHE_TAGS.gallery);
    expect(updated.displayName).toBe('Ana Nueva');

    // Comprueba que la caché local fue invalidada (vuelve a consultar al repository).
    repository.findById.mockClear();
    repository.findById.mockResolvedValue({
      userId: 'u-1',
      email: 'ana@test.com',
      displayName: 'Ana Nueva',
      avatarPath: null,
      role: 'customer',
      createdAt: new Date(),
    });
    const refetched = await service.ensureProfile({ id: 'u-1', email: 'ana@test.com', name: 'Ana Original' });
    expect(repository.findById).toHaveBeenCalledTimes(1);
    expect(refetched.displayName).toBe('Ana Nueva');
  });

  it('confirmAvatar ingesta imagen cuadrada 256, borra el avatar anterior y revalida galería', async () => {
    const { service, repository, storage, media, webCache } = setup();
    repository.findById.mockResolvedValue({
      userId: 'u-1',
      email: 'ana@test.com',
      displayName: 'Ana Editada',
      avatarPath: 'avatars/u-1/old.webp',
      role: 'customer',
      createdAt: new Date(),
    });
    media.ingestImage.mockResolvedValue('avatars/u-1/new.webp');
    repository.updateAvatarPath.mockResolvedValue({
      userId: 'u-1',
      email: 'ana@test.com',
      displayName: 'Ana Editada',
      avatarPath: 'avatars/u-1/new.webp',
      role: 'customer',
      createdAt: new Date(),
    });

    const updated = await service.confirmAvatar(baseUser, { key: 'uploads/u-1/temp.png' });

    expect(media.ingestImage).toHaveBeenCalledWith(baseUser, 'uploads/u-1/temp.png', 'avatars/u-1', {
      square: 256,
    });
    expect(repository.updateAvatarPath).toHaveBeenCalledWith('u-1', 'avatars/u-1/new.webp');
    expect(storage.remove).toHaveBeenCalledWith('avatars/u-1/old.webp');
    expect(webCache.revalidate).toHaveBeenCalledWith(CACHE_TAGS.gallery);
    expect(updated.avatarUrl).toBe('https://cdn.test/avatars/u-1/new.webp');
  });

  it('removeAvatar borra el archivo existente, limpia avatarPath y revalida galería', async () => {
    const { service, repository, storage, webCache } = setup();
    repository.findById.mockResolvedValue({
      userId: 'u-1',
      email: 'ana@test.com',
      displayName: 'Ana Editada',
      avatarPath: 'avatars/u-1/current.webp',
      role: 'customer',
      createdAt: new Date(),
    });
    repository.updateAvatarPath.mockResolvedValue({
      userId: 'u-1',
      email: 'ana@test.com',
      displayName: 'Ana Editada',
      avatarPath: null,
      role: 'customer',
      createdAt: new Date(),
    });

    const updated = await service.removeAvatar(baseUser);

    expect(storage.remove).toHaveBeenCalledWith('avatars/u-1/current.webp');
    expect(repository.updateAvatarPath).toHaveBeenCalledWith('u-1', null);
    expect(webCache.revalidate).toHaveBeenCalledWith(CACHE_TAGS.gallery);
    expect(updated.avatarUrl).toBeNull();
  });
});
