import type { FavoritesListDto, GalleryMineDto, MeDto, ProductAdminDto, UserAdminDto } from '@cva/shared';
import pg from 'pg';
import { inject } from 'vitest';
import {
  call,
  createGalleryPost,
  createProduct,
  fileStatus,
  jpegImage,
  newCustomer,
  OWNER,
  uploadFile,
} from '../support/client.js';

const db = new pg.Client({ connectionString: inject('databaseUrl') });

/** Rows a person still has in each table, read from the database because the API cannot show a deleted account. */
async function rowsOf(userId: string): Promise<{ profiles: number; favorites: number; posts: number }> {
  const { rows } = await db.query<{ profiles: number; favorites: number; posts: number }>(
    `SELECT (SELECT count(*)::int FROM profiles WHERE user_id = $1) AS profiles,
            (SELECT count(*)::int FROM favorites WHERE user_id = $1) AS favorites,
            (SELECT count(*)::int FROM gallery_posts WHERE user_id = $1) AS posts`,
    [userId],
  );
  return rows[0];
}

/** A customer with an avatar, a favorite, one approved photo and one pending photo. */
async function customerWithData(product: ProductAdminDto) {
  const { token, email } = newCustomer();
  const key = await uploadFile('/me/avatar/upload-url', token, await jpegImage(), 'image/jpeg');
  const profile = await call<MeDto>('POST', '/me/avatar', { token, body: { key } });
  await call<unknown>('PUT', `/me/favorites/${product.id}`, { token });
  const approved = await createGalleryPost(token, product.id);
  const pending = await createGalleryPost(token, product.id);
  await call<void>('PATCH', `/admin/gallery/${approved.id}`, { token: OWNER, body: { status: 'approved' } });
  const mine = await call<GalleryMineDto[]>('GET', '/gallery/mine', { token });
  const { avatarUrl, id } = profile.data;
  if (!avatarUrl || mine.data.length !== 2) throw new Error('The customer data was not created');
  return {
    token,
    email,
    id,
    fileUrls: [avatarUrl, ...mine.data.map((post) => post.imageUrl)],
    postIds: [approved.id, pending.id],
  };
}

describe('Cuenta propia', () => {
  beforeAll(() => db.connect());
  afterAll(() => db.end());

  describe('al borrar la cuenta', () => {
    let product: ProductAdminDto;
    let leaving: Awaited<ReturnType<typeof customerWithData>>;
    let staying: Awaited<ReturnType<typeof customerWithData>>;
    let deleteStatus: number;

    beforeAll(async () => {
      product = await createProduct();
      leaving = await customerWithData(product);
      staying = await customerWithData(product);
      // Proves the URLs worked before, so a later 404 means the file was removed.
      for (const url of leaving.fileUrls) expect(await fileStatus(url)).toBe(200);
      deleteStatus = (await call<void>('DELETE', '/me', { token: leaving.token })).status;
    });

    it('responde 204 y no quedan filas de esa persona en la base', async () => {
      expect(deleteStatus).toBe(204);
      expect(await rowsOf(leaving.id)).toEqual({ profiles: 0, favorites: 0, posts: 0 });
    });

    it('deja de servir su avatar y sus fotos, aprobadas o pendientes', async () => {
      for (const url of leaving.fileUrls) expect(await fileStatus(url)).toBe(404);
    });

    it('saca sus fotos de la galería pública y del panel del dueño', async () => {
      const gallery = await call<{ items: { id: string }[] }>('GET', `/gallery?productId=${product.id}`);
      const users = await call<UserAdminDto[]>('GET', '/admin/users', { token: OWNER });

      expect(gallery.data.items.map((post) => post.id)).toEqual([staying.postIds[0]]);
      expect(users.data.map((user) => user.id)).not.toContain(leaving.id);
    });

    it('no toca los datos ni los archivos de otra clienta', async () => {
      const favorites = await call<FavoritesListDto>('GET', '/me/favorites', { token: staying.token });
      const mine = await call<GalleryMineDto[]>('GET', '/gallery/mine', { token: staying.token });

      expect(await rowsOf(staying.id)).toEqual({ profiles: 1, favorites: 1, posts: 2 });
      expect(favorites.data.productIds).toEqual([product.id]);
      expect(mine.data.map((post) => post.id).sort()).toEqual([...staying.postIds].sort());
      for (const url of staying.fileUrls) expect(await fileStatus(url)).toBe(200);
    });

    it('volver a entrar crea una cuenta vacía', async () => {
      const me = await call<MeDto>('GET', '/me', { token: leaving.token });
      const favorites = await call<FavoritesListDto>('GET', '/me/favorites', { token: leaving.token });
      const mine = await call<GalleryMineDto[]>('GET', '/gallery/mine', { token: leaving.token });

      expect(me.data).toMatchObject({ id: leaving.id, email: leaving.email, avatarUrl: null, role: 'customer' });
      expect(favorites.data.productIds).toEqual([]);
      expect(mine.data).toEqual([]);
    });
  });

  describe('al cambiar el nombre', () => {
    it('lo guarda sin los espacios de los bordes', async () => {
      const { token } = newCustomer('Nombre Viejo');

      const updated = await call<MeDto>('PATCH', '/me', { token, body: { displayName: '  Nombre Nuevo  ' } });
      const me = await call<MeDto>('GET', '/me', { token });

      expect(updated.status).toBe(200);
      expect(updated.data.displayName).toBe('Nombre Nuevo');
      expect(me.data.displayName).toBe('Nombre Nuevo');
    });

    it.each([
      ['vacío', { displayName: '' }],
      ['solo con espacios', { displayName: '    ' }],
      ['de un solo carácter', { displayName: 'A' }],
      ['de más de 80 caracteres', { displayName: 'a'.repeat(81) }],
      ['que no es texto', { displayName: 123 }],
      ['ausente', {}],
    ])('rechaza un nombre %s y conserva el anterior', async (_case, body) => {
      const { token } = newCustomer('Nombre Original');

      const rejected = await call('PATCH', '/me', { token, body });
      const me = await call<MeDto>('GET', '/me', { token });

      expect(rejected.status).toBe(400);
      expect(rejected.data.details?.[0]).toMatch(/^displayName: /);
      expect(me.data.displayName).toBe('Nombre Original');
    });
  });
});
