import type { MeDto, UserAdminDto, UserDetailDto } from '@cva/shared';
import { call, createGalleryPost, createProduct, fileStatus, newCustomer, OWNER } from '../support/client.js';

const UNKNOWN_ID = 'dev-0000000000000000';

async function register(name = 'Clienta Prueba') {
  const customer = newCustomer(name);
  const me = await call<MeDto>('GET', '/me', { token: customer.token });
  return { ...customer, id: me.data.id };
}

describe('Usuarios en el panel del dueño', () => {
  it('lista a la clienta con su rol y su cantidad de fotos', async () => {
    const customer = await register('Lista Prueba');
    const product = await createProduct();
    await createGalleryPost(customer.token, product.id);

    const users = await call<UserAdminDto[]>('GET', '/admin/users', { token: OWNER });

    expect(users.status).toBe(200);
    expect(users.data.find((user) => user.id === customer.id)).toMatchObject({
      email: customer.email,
      displayName: 'Lista Prueba',
      role: 'customer',
      galleryPosts: 1,
    });
  });

  it('muestra el detalle con las fotos pendientes y los favoritos', async () => {
    const customer = await register();
    const product = await createProduct();
    const post = await createGalleryPost(customer.token, product.id);
    await call<unknown>('PUT', `/me/favorites/${product.id}`, { token: customer.token });

    const detail = await call<UserDetailDto>('GET', `/admin/users/${customer.id}`, { token: OWNER });

    expect(detail.status).toBe(200);
    expect(detail.data).toMatchObject({ id: customer.id, email: customer.email, galleryPosts: 1 });
    expect(detail.data.photos).toMatchObject([{ id: post.id, status: 'pending' }]);
    expect(detail.data.favorites.map((favorite) => favorite.id)).toEqual([product.id]);
  });

  it('cambia el nombre de una clienta y ella lo ve enseguida', async () => {
    const customer = await register('Nombre Viejo');

    const renamed = await call<UserDetailDto>('PATCH', `/admin/users/${customer.id}`, {
      token: OWNER,
      body: { displayName: 'Renombrada por el Dueño' },
    });
    const me = await call<MeDto>('GET', '/me', { token: customer.token });

    expect(renamed.status).toBe(200);
    expect(renamed.data.displayName).toBe('Renombrada por el Dueño');
    expect(me.data.displayName).toBe('Renombrada por el Dueño');
  });

  it('borra una clienta junto con sus fotos', async () => {
    const customer = await register();
    const product = await createProduct();
    const post = await createGalleryPost(customer.token, product.id);
    expect(await fileStatus(post.imageUrl)).toBe(200);

    const deleted = await call<void>('DELETE', `/admin/users/${customer.id}`, { token: OWNER });

    expect(deleted.status).toBe(204);
    expect((await call('GET', `/admin/users/${customer.id}`, { token: OWNER })).status).toBe(404);
    expect(await fileStatus(post.imageUrl)).toBe(404);
  });

  it('no permite borrar la cuenta del dueño', async () => {
    const owner = await call<MeDto>('GET', '/me', { token: OWNER });

    const rejected = await call('DELETE', `/admin/users/${owner.data.id}`, { token: OWNER });

    expect(rejected.status).toBe(403);
    expect(rejected.data.message).toBe('La cuenta del dueño no se puede borrar');
    expect((await call<UserDetailDto>('GET', `/admin/users/${owner.data.id}`, { token: OWNER })).status).toBe(200);
  });

  it.each([
    ['ver', 'GET', undefined],
    ['renombrar', 'PATCH', { displayName: 'Nadie Conocido' }],
    ['borrar', 'DELETE', undefined],
  ] as const)('%s un usuario que no existe responde 404', async (_action, method, body) => {
    const response = await call(method, `/admin/users/${UNKNOWN_ID}`, { token: OWNER, body });

    expect(response.status).toBe(404);
    expect(response.data).toEqual({ statusCode: 404, message: 'Ese usuario no existe' });
  });

  it.each([
    ['un nombre vacío', { displayName: '' }],
    ['un nombre demasiado largo', { displayName: 'a'.repeat(81) }],
    ['un nombre que no es texto', { displayName: ['Ana'] }],
    ['un cuerpo sin nombre', { role: 'owner' }],
  ])('rechaza %s con 400 y no cambia nada', async (_case, body) => {
    const customer = await register('Sin Cambios');

    const rejected = await call('PATCH', `/admin/users/${customer.id}`, { token: OWNER, body });
    const detail = await call<UserDetailDto>('GET', `/admin/users/${customer.id}`, { token: OWNER });

    expect(rejected.status).toBe(400);
    expect(detail.data).toMatchObject({ displayName: 'Sin Cambios', role: 'customer' });
  });
});
