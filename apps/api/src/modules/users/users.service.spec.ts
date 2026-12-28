import { CACHE_TAGS, type MeDto } from '@cva/shared';
import { pendingUserId, UsersService } from './users.service.js';

function setup() {
  const repository = {
    findById: vi.fn(),
    findByIds: vi.fn(),
    list: vi.fn(),
    findByEmail: vi.fn().mockResolvedValue(null),
    create: vi.fn(),
    change: vi.fn().mockResolvedValue(false),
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

    // Verifies that the local cache was invalidated (queries the repository again).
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

  it('forget obliga a volver a la base: tras la baja se crea un perfil nuevo', async () => {
    const { service, repository } = setup();
    const row = { userId: 'u-1', email: 'ana@test.com', displayName: 'Ana', avatarPath: null, role: 'customer' };
    const identity = { id: 'u-1', email: 'ana@test.com', name: 'Ana' };
    repository.findById.mockResolvedValueOnce(row).mockResolvedValueOnce(null);
    repository.upsert.mockResolvedValue(row);

    await service.ensureProfile(identity);
    service.forget('u-1');
    await service.ensureProfile(identity);

    expect(repository.upsert).toHaveBeenCalledTimes(1);
  });

  it('un pedido que empezó antes de la baja no deja el perfil viejo en el atajo', async () => {
    const { service, repository } = setup();
    const row = { userId: 'u-1', email: 'ana@test.com', displayName: 'Ana', avatarPath: null, role: 'customer' };
    const identity = { id: 'u-1', email: 'ana@test.com', name: 'Ana' };
    let release: (value: typeof row) => void = () => undefined;
    repository.findById.mockReturnValueOnce(new Promise((resolve) => (release = resolve))).mockResolvedValueOnce(null);
    repository.upsert.mockResolvedValue(row);

    const inFlight = service.ensureProfile(identity);
    service.forget('u-1');
    release(row);
    await inFlight;
    await service.ensureProfile(identity);

    // Without the generation counter, the second call would hit the cache instead of the DB.
    expect(repository.findById).toHaveBeenCalledTimes(2);
    expect(repository.upsert).toHaveBeenCalledTimes(1);
  });
});

describe('UsersService: gestión del dueño', () => {
  const createdAt = new Date('2026-03-15T12:00:00Z');
  const pendingId = pendingUserId('beto@test.com');
  const beto = {
    userId: pendingId,
    email: 'beto@test.com',
    displayName: 'Beto',
    avatarPath: null,
    role: 'customer',
    createdAt,
  };
  const ana = { ...beto, userId: 'u-1', email: 'ana@test.com', displayName: 'Ana' };

  it('agrega a alguien por email y queda a la espera de su primer ingreso', async () => {
    const { service, repository } = setup();
    repository.create.mockResolvedValue(beto);

    const user = await service.create({ email: 'beto@test.com', displayName: 'Beto' });

    expect(repository.create).toHaveBeenCalledWith({
      userId: pendingId,
      email: 'beto@test.com',
      displayName: 'Beto',
      role: 'customer',
    });
    expect(user).toMatchObject({ pending: true, createdAt: createdAt.toISOString() });
  });

  it('no repite un email, ni siquiera con dos pedidos a la vez', async () => {
    const { service, repository } = setup();
    repository.findByEmail.mockResolvedValueOnce(ana);
    await expect(service.create({ email: 'ana@test.com', displayName: 'Ana' })).rejects.toMatchObject({ status: 409 });
    expect(repository.create).not.toHaveBeenCalled();

    repository.create.mockRejectedValue(Object.assign(new Error('unique'), { code: 'P2002' }));
    await expect(service.create({ email: 'beto@test.com', displayName: 'Beto' })).rejects.toMatchObject({
      status: 409,
    });
  });

  it('al entrar por primera vez toma el perfil que cargó el dueño, con su nombre', async () => {
    const { service, repository } = setup();
    repository.findById.mockResolvedValueOnce(null).mockResolvedValueOnce({ ...beto, userId: 'google-1' });
    repository.change.mockResolvedValue(true);

    const profile = await service.ensureProfile({ id: 'google-1', email: 'beto@test.com', name: 'Roberto G.' });

    expect(repository.change).toHaveBeenCalledWith(pendingId, {
      userId: 'google-1',
      role: 'customer',
      createdAt: expect.any(Date),
    });
    expect(repository.upsert).not.toHaveBeenCalled();
    expect(profile).toMatchObject({ id: 'google-1', displayName: 'Beto' });
  });

  it('cambia el nombre de quien ya entró, pero no su email', async () => {
    const { service, repository, webCache } = setup();
    repository.findById.mockResolvedValue(ana);
    repository.change.mockResolvedValue(true);

    await service.update('u-1', { displayName: 'Ana María', email: 'ana@test.com' });
    expect(repository.change).toHaveBeenCalledWith('u-1', { displayName: 'Ana María' });
    expect(webCache.revalidate).toHaveBeenCalledWith(CACHE_TAGS.gallery);

    repository.change.mockClear();
    await expect(service.update('u-1', { email: 'otro@test.com' })).rejects.toMatchObject({ status: 400 });
    expect(repository.change).not.toHaveBeenCalled();
  });

  it('corrige el email de quien todavía no entró, y el nuevo es el que lo reconoce', async () => {
    const { service, repository } = setup();
    const nextId = pendingUserId('roberto@test.com');
    repository.findById.mockImplementation(async (id: string) =>
      id === pendingId ? beto : { ...beto, userId: nextId, email: 'roberto@test.com' },
    );
    repository.change.mockResolvedValue(true);

    const user = await service.update(pendingId, { email: 'roberto@test.com' });

    expect(repository.change).toHaveBeenCalledWith(pendingId, {
      userId: nextId,
      email: 'roberto@test.com',
      role: 'customer',
    });
    expect(user).toMatchObject({ id: nextId, pending: true });
  });

  it('avisa si el usuario no existe', async () => {
    const { service, repository } = setup();
    repository.findById.mockResolvedValue(null);
    await expect(service.get('nadie')).rejects.toMatchObject({ status: 404 });
    await expect(service.update('nadie', { displayName: 'Nadie' })).rejects.toMatchObject({ status: 404 });
  });
});
