import { AdminUsersService } from './admin-users.service.js';

const ana = {
  id: 'u-1',
  email: 'ana@test.com',
  displayName: 'Ana',
  avatarUrl: null,
  role: 'customer',
  createdAt: '2026-03-15T12:00:00.000Z',
  pending: false,
};

function setup(user: Record<string, unknown> = ana) {
  const users = {
    list: vi.fn().mockResolvedValue([ana, { ...ana, id: 'u-2' }]),
    get: vi.fn().mockResolvedValue(user),
    create: vi.fn().mockResolvedValue(user),
    update: vi.fn().mockResolvedValue({ ...user, id: 'u-nuevo' }),
  };
  const gallery = {
    countByUser: vi.fn().mockResolvedValue(new Map([['u-1', 3]])),
    listMine: vi.fn().mockResolvedValue([{ id: 'foto-1' }]),
  };
  const favorites = { list: vi.fn().mockResolvedValue({ productIds: ['p-1'], items: [{ id: 'p-1' }] }) };
  const account = { deleteAccount: vi.fn().mockResolvedValue(undefined) };
  const service = new AdminUsersService(users as never, gallery as never, favorites as never, account as never);
  return { service, users, account };
}

describe('AdminUsersService', () => {
  it('lista los usuarios con la cantidad de fotos de cada uno', async () => {
    const list = await setup().service.list();
    expect(list.map((user) => [user.id, user.galleryPosts])).toEqual([
      ['u-1', 3],
      ['u-2', 0],
    ]);
  });

  it('la ficha junta datos, fotos y favoritos', async () => {
    await expect(setup().service.detail('u-1')).resolves.toEqual({
      ...ana,
      galleryPosts: 3,
      photos: [{ id: 'foto-1' }],
      favorites: [{ id: 'p-1' }],
    });
  });

  it('después de editar devuelve la ficha del id vigente, que cambia con el email', async () => {
    const { service, users } = setup();
    await service.update('u-1', { email: 'otra@test.com' });
    expect(users.get).toHaveBeenLastCalledWith('u-nuevo');
  });

  it('borra a un cliente con todo lo suyo', async () => {
    const { service, account } = setup();
    await service.delete('u-1');
    expect(account.deleteAccount).toHaveBeenCalledWith(ana);
  });

  it('nunca borra a un dueño', async () => {
    const { service, account } = setup({ ...ana, role: 'owner' });
    await expect(service.delete('u-1')).rejects.toMatchObject({ status: 403 });
    expect(account.deleteAccount).not.toHaveBeenCalled();
  });
});
