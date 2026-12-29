import type {
  CategoryDto,
  ImageDto,
  Paginated,
  ProductAdminDto,
  ProductDetailDto,
  ProductFacetsDto,
  ProductSummaryDto,
} from '@cva/shared';
import { call, createProduct, fileStatus, jpegImage, OWNER, uniqueId, uploadFile } from '../support/client.js';

const names = (page: Paginated<ProductSummaryDto>): string[] => page.items.map((item) => item.name).sort();

async function search(query: Record<string, string>) {
  return call<Paginated<ProductSummaryDto>>('GET', `/products?${new URLSearchParams(query)}`);
}

async function createCategory(name: string): Promise<CategoryDto> {
  return (await call<CategoryDto>('POST', '/admin/categories', { token: OWNER, body: { name } })).data;
}

async function addPhoto(productId: string): Promise<ImageDto> {
  const base = `/admin/products/${productId}/images`;
  const key = await uploadFile(`${base}/upload-url`, OWNER, await jpegImage(), 'image/jpeg');
  return (await call<ImageDto>('POST', base, { token: OWNER, body: { key } })).data;
}

async function publicDetail(product: ProductAdminDto): Promise<ProductDetailDto> {
  return (await call<ProductDetailDto>('GET', `/products/${product.slug}`)).data;
}

describe('Filtros del catálogo', () => {
  // Every search includes this marker, so other products never change the results.
  const marker = uniqueId();
  const wood = `Algarrobo ${marker}`;
  const otherWood = `Pino ${marker}`;
  const mesa = `Mesa ${marker}`;
  const silla = `Silla ${marker}`;
  const banco = `Banco ${marker}`;
  let tables: CategoryDto;

  beforeAll(async () => {
    tables = await createCategory(`Mesas ${marker}`);
    const chairs = await createCategory(`Sillas ${marker}`);
    await createProduct({ name: mesa, categoryId: tables.id, woods: [wood], featured: true });
    await createProduct({ name: silla, categoryId: chairs.id, woods: [otherWood] });
    await createProduct({ name: banco, categoryId: chairs.id, woods: [wood, otherWood] });
  });

  it('busca por texto sin distinguir mayúsculas', async () => {
    const { data } = await search({ q: `MESA ${marker.toUpperCase()}` });

    expect(data.total).toBe(1);
    expect(names(data)).toEqual([mesa]);
  });

  it('filtra por madera, incluso en muebles con varias', async () => {
    const { data } = await search({ wood });

    expect(names(data)).toEqual([banco, mesa]);
  });

  it('filtra por categoría', async () => {
    const { data } = await search({ category: tables.slug });

    expect(names(data)).toEqual([mesa]);
  });

  it('una categoría que no existe da una lista vacía', async () => {
    const { status, data } = await search({ category: `no-existe-${marker}` });

    expect(status).toBe(200);
    expect(data).toMatchObject({ items: [], total: 0 });
  });

  it('filtra los destacados y combina filtros', async () => {
    const featured = await search({ q: marker, featured: 'true' });
    const combined = await search({ wood: otherWood, q: 'banco' });

    expect(names(featured.data)).toEqual([mesa]);
    expect(names(combined.data)).toEqual([banco]);
  });

  it('pagina sin repetir ni perder muebles y muestra primero el destacado', async () => {
    const first = await search({ q: marker, pageSize: '2', page: '1' });
    const second = await search({ q: marker, pageSize: '2', page: '2' });
    const beyond = await search({ q: marker, pageSize: '2', page: '3' });

    expect(first.data).toMatchObject({ total: 3, page: 1, pageSize: 2 });
    expect(first.data.items.map((item) => item.name)[0]).toBe(mesa);
    expect([...first.data.items, ...second.data.items].map((item) => item.name).sort()).toEqual([banco, mesa, silla]);
    expect(beyond.data).toMatchObject({ items: [], total: 3 });
  });

  it.each(['page=0', 'page=abc', 'pageSize=61', 'featured=si'])('rechaza el filtro inválido %s', async (query) => {
    expect((await call('GET', `/products?${query}`)).status).toBe(400);
  });
});

describe('Direcciones y nombres repetidos', () => {
  it('dos muebles con el mismo nombre reciben -2 y -3', async () => {
    const id = uniqueId();
    const name = `Ropero ${id}`;

    const first = await createProduct({ name });
    const second = await createProduct({ name });
    const third = await createProduct({ name });

    expect([first.slug, second.slug, third.slug]).toEqual([`ropero-${id}`, `ropero-${id}-2`, `ropero-${id}-3`]);
  });

  it('cambiar la dirección a la de otro mueble da 409', async () => {
    const first = await createProduct();
    const second = await createProduct();

    const rejected = await call('PATCH', `/admin/products/${second.id}`, { token: OWNER, body: { slug: first.slug } });

    expect(rejected.status).toBe(409);
  });

  it('una categoría repetida da 409, aunque cambien las mayúsculas', async () => {
    const name = `Placares ${uniqueId()}`;
    await createCategory(name);

    const rejected = await call('POST', '/admin/categories', { token: OWNER, body: { name: name.toUpperCase() } });

    expect(rejected.status).toBe(409);
    expect(rejected.data.message).toBe('Ya hay una categoría con ese nombre');
  });
});

describe('Muebles sin publicar', () => {
  it.each(['draft', 'hidden'] as const)('un mueble en estado %s no aparece en el sitio público', async (status) => {
    const marker = uniqueId();
    const wood = `Cedro ${marker}`;
    const product = await createProduct({ name: `Cómoda ${marker}`, woods: [wood], status });

    const list = await search({ q: marker });
    const detail = await call('GET', `/products/${product.slug}`);
    const facets = await call<ProductFacetsDto>('GET', '/products/facets');

    expect(list.data).toMatchObject({ items: [], total: 0 });
    expect(detail.status).toBe(404);
    expect(facets.data.woods).not.toContain(wood);
  });

  it('al publicarlo aparece en la lista, el detalle y los filtros', async () => {
    const marker = uniqueId();
    const wood = `Cedro ${marker}`;
    const product = await createProduct({ name: `Cómoda ${marker}`, woods: [wood], status: 'draft' });

    await call<unknown>('PATCH', `/admin/products/${product.id}`, { token: OWNER, body: { status: 'published' } });
    const list = await search({ q: marker });
    const facets = await call<ProductFacetsDto>('GET', '/products/facets');

    expect(list.data.total).toBe(1);
    expect((await publicDetail(product)).id).toBe(product.id);
    expect(facets.data.woods).toContain(wood);
  });
});

describe('Fotos de un mueble', () => {
  async function productWithPhotos() {
    const product = await createProduct();
    const first = await addPhoto(product.id);
    const second = await addPhoto(product.id);
    return { product, first, second };
  }

  it('reordenar las fotos cambia la portada', async () => {
    const { product, first, second } = await productWithPhotos();
    expect((await publicDetail(product)).coverUrl).toBe(first.url);

    const reordered = await call<ImageDto[]>('PUT', `/admin/products/${product.id}/images/order`, {
      token: OWNER,
      body: { ids: [second.id, first.id] },
    });
    const detail = await publicDetail(product);

    expect(reordered.status).toBe(200);
    expect(reordered.data.map((image) => image.id)).toEqual([second.id, first.id]);
    expect(detail.images.map((image) => image.id)).toEqual([second.id, first.id]);
    expect(detail.coverUrl).toBe(second.url);
  });

  it('rechaza un orden sin fotos', async () => {
    const product = await createProduct();

    const rejected = await call('PUT', `/admin/products/${product.id}/images/order`, {
      token: OWNER,
      body: { ids: [] },
    });

    expect(rejected.status).toBe(400);
  });

  it('borrar una foto deja las otras y deja de servir su archivo', async () => {
    const { product, first, second } = await productWithPhotos();

    const deleted = await call<void>('DELETE', `/admin/products/${product.id}/images/${first.id}`, { token: OWNER });
    const detail = await publicDetail(product);

    expect(deleted.status).toBe(204);
    expect(detail.images.map((image) => image.id)).toEqual([second.id]);
    expect(detail.coverUrl).toBe(second.url);
    expect(await fileStatus(first.url)).toBe(404);
    expect(await fileStatus(second.url)).toBe(200);
  });

  it('no permite borrar la foto de un mueble desde otro', async () => {
    const { product, first } = await productWithPhotos();
    const other = await createProduct();

    const rejected = await call('DELETE', `/admin/products/${other.id}/images/${first.id}`, { token: OWNER });

    expect(rejected.status).toBe(404);
    expect(rejected.data.message).toBe('La foto no existe');
    expect((await publicDetail(product)).images).toHaveLength(2);
    expect(await fileStatus(first.url)).toBe(200);
  });

  it('el orden enviado a un mueble no mueve las fotos de otro', async () => {
    const { product, first, second } = await productWithPhotos();
    const other = await createProduct();

    await call<ImageDto[]>('PUT', `/admin/products/${other.id}/images/order`, {
      token: OWNER,
      body: { ids: [second.id, first.id] },
    });

    expect((await publicDetail(product)).images.map((image) => image.id)).toEqual([first.id, second.id]);
  });
});
