import { CACHE_TAGS, type ProductInput, type ProductQuery } from '@cva/shared';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ProductsService } from '../products.service.js';

const CATEGORY = { id: 'cat-1', name: 'Mesas', slug: 'mesas', sortOrder: 0 };
const QUERY: ProductQuery = { page: 1, pageSize: 12 };
const INPUT: ProductInput = {
  categoryId: 'cat-1',
  name: 'Mesa Ratona Ñandú',
  description: '',
  price: null,
  widthCm: null,
  depthCm: null,
  heightCm: null,
  woods: [],
  materials: '',
  status: 'draft',
  featured: false,
};

type Row = ReturnType<typeof productRow>;

function productRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'p-1',
    categoryId: 'cat-1',
    name: 'Mesa',
    slug: 'mesa',
    description: 'Una mesa',
    price: null as unknown,
    widthCm: 100 as number | null,
    depthCm: 60 as number | null,
    heightCm: 45 as number | null,
    woods: ['roble'],
    materials: 'Madera maciza',
    status: 'published',
    featured: false,
    createdAt: new Date('2026-01-02T03:04:05.000Z'),
    updatedAt: new Date('2026-02-03T04:05:06.000Z'),
    ...overrides,
  };
}

function setup(stored: Row[] = []) {
  const rows = [...stored];
  const calls: string[] = [];
  const repository = {
    findPage: vi.fn(async (_where: unknown, _page: number, _pageSize: number) => ({ rows, total: rows.length })),
    findMany: vi.fn(async (_where: unknown) => rows),
    findBySlug: vi.fn(async (slug: string) => rows.find((row) => row.slug === slug) ?? null),
    findById: vi.fn(async (id: string) => rows.find((row) => row.id === id) ?? null),
    create: vi.fn(async (data: Record<string, unknown>) => {
      const row = productRow({ ...data, id: 'p-new' });
      rows.push(row);
      return row;
    }),
    update: vi.fn(async (_id: string, _data: unknown) => undefined),
    delete: vi.fn(async (_id: string) => void calls.push('row')),
    publishedWoods: vi.fn(async () => ['roble']),
  };
  const categories = {
    findBySlug: vi.fn(async (slug: string) => (slug === CATEGORY.slug ? CATEGORY : null)),
    findByIds: vi.fn(async (_ids: string[]) => new Map([[CATEGORY.id, CATEGORY]])),
    getOrFail: vi.fn(async (id: string) => {
      if (id !== CATEGORY.id) throw new NotFoundException('La categoría no existe');
      return CATEGORY;
    }),
  };
  const images = new Map<string, { url: string }[]>();
  const publicModels = new Map<string, { posterUrl: string | null }>();
  const statuses = new Map<string, string>();
  const media = {
    listByProducts: vi.fn(async (_ids: string[]) => images),
    removeAllForProduct: vi.fn(async (_id: string) => void calls.push('photos')),
  };
  const models = {
    publicByProducts: vi.fn(async (_ids: string[]) => publicModels),
    productIdsWithModel: vi.fn(async () => ['p-1', 'p-2']),
    statusByProducts: vi.fn(async (_ids: string[]) => statuses),
    getAdmin: vi.fn(async (_id: string) => null),
    removeForProduct: vi.fn(async (_id: string) => void calls.push('model')),
  };
  const webCache = { revalidate: vi.fn() };
  const service = new ProductsService(
    repository as never,
    categories as never,
    media as never,
    models as never,
    webCache as never,
  );
  return { service, repository, categories, media, models, webCache, images, publicModels, statuses, calls };
}

describe('ProductsService', () => {
  describe('catálogo público', () => {
    it('lista solo publicados y repite la paginación pedida', async () => {
      const { service, repository } = setup();

      await expect(service.list({ page: 3, pageSize: 5 })).resolves.toEqual({
        items: [],
        total: 0,
        page: 3,
        pageSize: 5,
      });

      expect(repository.findPage).toHaveBeenCalledWith({ status: 'published' }, 3, 5);
    });

    it('devuelve una página vacía sin consultar productos si la categoría no existe', async () => {
      const { service, repository } = setup([productRow()]);

      await expect(service.list({ page: 2, pageSize: 4, category: 'sillas' })).resolves.toEqual({
        items: [],
        total: 0,
        page: 2,
        pageSize: 4,
      });

      expect(repository.findPage).not.toHaveBeenCalled();
    });

    it('traduce los filtros a la consulta', async () => {
      const { service, repository } = setup();

      await service.list({ ...QUERY, category: 'mesas', wood: 'roble', q: 'ratona', featured: true, with3d: true });

      expect(repository.findPage).toHaveBeenCalledWith(
        {
          status: 'published',
          categoryId: 'cat-1',
          woods: { has: 'roble' },
          name: { contains: 'ratona', mode: 'insensitive' },
          featured: true,
          id: { in: ['p-1', 'p-2'] },
        },
        1,
        12,
      );
    });

    it.each([
      ['no existe', []],
      ['está en borrador', [productRow({ status: 'draft' })]],
      ['está oculto', [productRow({ status: 'hidden' })]],
    ])('avisa que el mueble no existe si %s', async (_, stored) => {
      const result = setup(stored).service.detailBySlug('mesa');

      await expect(result).rejects.toThrow(NotFoundException);
      await expect(result).rejects.toThrow('El mueble no existe');
    });

    it('devuelve el detalle completo de un producto publicado', async () => {
      const { service, images, publicModels } = setup([productRow({ price: '1500.50' })]);
      images.set('p-1', [{ url: 'https://cdn.test/1.webp' }, { url: 'https://cdn.test/2.webp' }]);
      publicModels.set('p-1', { posterUrl: 'https://cdn.test/poster.webp' });

      await expect(service.detailBySlug('mesa')).resolves.toEqual({
        id: 'p-1',
        name: 'Mesa',
        slug: 'mesa',
        category: { id: 'cat-1', name: 'Mesas', slug: 'mesas' },
        price: 1500.5,
        coverUrl: 'https://cdn.test/1.webp',
        has3d: true,
        woods: ['roble'],
        featured: false,
        status: 'published',
        description: 'Una mesa',
        widthCm: 100,
        depthCm: 60,
        heightCm: 45,
        materials: 'Madera maciza',
        images: [{ url: 'https://cdn.test/1.webp' }, { url: 'https://cdn.test/2.webp' }],
        model: { posterUrl: 'https://cdn.test/poster.webp' },
      });
    });

    it('devuelve el detalle sin fotos ni modelo con valores vacíos', async () => {
      await expect(setup([productRow()]).service.detailBySlug('mesa')).resolves.toMatchObject({
        price: null,
        coverUrl: null,
        has3d: false,
        images: [],
        model: null,
      });
    });

    it('usa el poster del modelo como portada cuando no hay fotos', async () => {
      const { service, publicModels } = setup([productRow()]);
      publicModels.set('p-1', { posterUrl: 'https://cdn.test/poster.webp' });

      const { items } = await service.list(QUERY);

      expect(items[0]).toMatchObject({ coverUrl: 'https://cdn.test/poster.webp', has3d: true });
    });

    it('deja nombre y dirección de categoría vacíos si la categoría no aparece', async () => {
      const { service } = setup([productRow({ categoryId: 'cat-borrada' })]);

      const { items } = await service.list(QUERY);

      expect(items[0].category).toEqual({ id: 'cat-borrada', name: '', slug: '' });
    });

    it('ofrece las maderas de los productos publicados', async () => {
      await expect(setup().service.facets()).resolves.toEqual({ woods: ['roble'] });
    });
  });

  describe('consultas para otros módulos', () => {
    it('arma las referencias publicadas sin repetir ids', async () => {
      const { service, repository } = setup([productRow()]);

      const refs = await service.refs(['p-1', 'p-1']);

      expect([...refs]).toEqual([['p-1', { id: 'p-1', name: 'Mesa', slug: 'mesa', categorySlug: 'mesas' }]]);
      expect(repository.findMany).toHaveBeenCalledWith({ id: { in: ['p-1'] }, status: 'published' });
    });

    it('busca resúmenes solo publicados y sin repetir ids', async () => {
      const { service, repository } = setup([productRow()]);

      await expect(service.findPublishedSummariesByIds(['p-1', 'p-1'])).resolves.toMatchObject([{ id: 'p-1' }]);

      expect(repository.findMany).toHaveBeenCalledWith({ id: { in: ['p-1'] }, status: 'published' });
    });

    it('no consulta nada con una lista vacía', async () => {
      const { service, repository } = setup([productRow()]);

      await expect(service.refs([])).resolves.toEqual(new Map());
      await expect(service.findPublishedSummariesByIds([])).resolves.toEqual([]);

      expect(repository.findMany).not.toHaveBeenCalled();
    });

    it('devuelve los ids publicados de una categoría', async () => {
      const { service, repository } = setup([productRow()]);

      await expect(service.publishedIdsByCategorySlug('mesas')).resolves.toEqual(['p-1']);

      expect(repository.findMany).toHaveBeenCalledWith({ categoryId: 'cat-1', status: 'published' });
    });

    it('no devuelve ids si la categoría no existe', async () => {
      const { service, repository } = setup([productRow()]);

      await expect(service.publishedIdsByCategorySlug('sillas')).resolves.toEqual([]);

      expect(repository.findMany).not.toHaveBeenCalled();
    });

    it.each([
      ['publicado', [productRow()], true],
      ['en borrador', [productRow({ status: 'draft' })], false],
      ['inexistente', [], false],
    ])('informa si un producto %s está publicado', async (_, stored, expected) => {
      await expect(setup(stored).service.isPublished('p-1')).resolves.toBe(expected);
    });

    it('devuelve las medidas del producto', async () => {
      await expect(setup([productRow()]).service.dimensions('p-1')).resolves.toEqual({
        widthCm: 100,
        depthCm: 60,
        heightCm: 45,
      });
    });

    it('avisa si se piden medidas de un producto que no existe', async () => {
      const result = setup().service.dimensions('p-1');

      await expect(result).rejects.toThrow(NotFoundException);
      await expect(result).rejects.toThrow('El producto no existe');
    });
  });

  describe('panel del dueño', () => {
    it('filtra por estado y nombre, e informa estado del modelo y fecha de edición', async () => {
      const { service, repository, statuses } = setup([
        productRow({ status: 'draft' }),
        productRow({ id: 'p-2', slug: 'banco', status: 'draft' }),
      ]);
      statuses.set('p-2', 'ready');

      const page = await service.adminList({ page: 2, pageSize: 50, status: 'draft', q: 'me' });

      expect(repository.findPage).toHaveBeenCalledWith(
        { status: 'draft', name: { contains: 'me', mode: 'insensitive' } },
        2,
        50,
      );
      expect(page).toMatchObject({ total: 2, page: 2, pageSize: 50 });
      expect(page.items.map(({ id, modelStatus, updatedAt }) => ({ id, modelStatus, updatedAt }))).toEqual([
        { id: 'p-1', modelStatus: null, updatedAt: '2026-02-03T04:05:06.000Z' },
        { id: 'p-2', modelStatus: 'ready', updatedAt: '2026-02-03T04:05:06.000Z' },
      ]);
    });

    it('sin filtros lista todos los estados', async () => {
      const { service, repository } = setup();

      await service.adminList({ page: 1, pageSize: 50 });

      expect(repository.findPage).toHaveBeenCalledWith({}, 1, 50);
    });

    it('no crea el producto si la categoría no existe', async () => {
      const { service, repository, webCache } = setup();

      await expect(service.create({ ...INPUT, categoryId: 'otra' })).rejects.toThrow('La categoría no existe');

      expect(repository.create).not.toHaveBeenCalled();
      expect(webCache.revalidate).not.toHaveBeenCalled();
    });

    it('crea el producto con la dirección armada desde el nombre y actualiza la web', async () => {
      const { service, webCache } = setup();

      await expect(service.create(INPUT)).resolves.toMatchObject({
        id: 'p-new',
        slug: 'mesa-ratona-nandu',
        modelAdmin: null,
        createdAt: '2026-01-02T03:04:05.000Z',
        updatedAt: '2026-02-03T04:05:06.000Z',
      });

      expect(webCache.revalidate).toHaveBeenCalledWith(CACHE_TAGS.products);
    });

    it.each([
      [['mesa'], 'mesa-2'],
      [['mesa', 'mesa-2'], 'mesa-3'],
    ])('si las direcciones %j están ocupadas usa %s', async (taken, expected) => {
      const { service } = setup(taken.map((slug, index) => productRow({ id: `p-${index}`, slug })));

      await expect(service.create({ ...INPUT, name: 'Mesa' })).resolves.toMatchObject({ slug: expected });
    });

    it('rechaza un nombre que no sirve para armar la dirección', async () => {
      const { service, repository } = setup();

      const result = service.create({ ...INPUT, name: '¡¡!!' });

      await expect(result).rejects.toThrow(ConflictException);
      await expect(result).rejects.toThrow('El nombre no sirve para armar la dirección del producto');
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('avisa si se edita un producto que no existe', async () => {
      const { service, repository } = setup();

      await expect(service.update('p-1', { name: 'Otra' })).rejects.toThrow(NotFoundException);

      expect(repository.update).not.toHaveBeenCalled();
    });

    it('no guarda cambios si la dirección ya la usa otro producto', async () => {
      const { service, repository, webCache } = setup([productRow(), productRow({ id: 'p-2', slug: 'banco' })]);

      const result = service.update('p-1', { slug: 'banco' });

      await expect(result).rejects.toThrow(ConflictException);
      await expect(result).rejects.toThrow('Esa dirección ya la usa otro producto');
      expect(repository.update).not.toHaveBeenCalled();
      expect(webCache.revalidate).not.toHaveBeenCalled();
    });

    it('permite guardar con la misma dirección y actualiza productos y galería', async () => {
      const { service, repository, webCache } = setup([productRow()]);

      await service.update('p-1', { slug: 'mesa', featured: true });

      expect(repository.findBySlug).not.toHaveBeenCalled();
      expect(repository.update).toHaveBeenCalledWith('p-1', { slug: 'mesa', featured: true });
      expect(webCache.revalidate).toHaveBeenCalledWith(CACHE_TAGS.products, CACHE_TAGS.gallery);
    });

    it('no guarda cambios si la nueva categoría no existe', async () => {
      const { service, repository } = setup([productRow()]);

      await expect(service.update('p-1', { categoryId: 'otra' })).rejects.toThrow('La categoría no existe');

      expect(repository.update).not.toHaveBeenCalled();
    });

    it('no borra nada si el producto no existe', async () => {
      const { service, calls, webCache } = setup();

      await expect(service.delete('p-1')).rejects.toThrow(NotFoundException);

      expect(calls).toEqual([]);
      expect(webCache.revalidate).not.toHaveBeenCalled();
    });

    it('borra fotos, modelo y por último el producto, y actualiza la web', async () => {
      const { service, calls, webCache } = setup([productRow()]);

      await service.delete('p-1');

      expect(calls).toEqual(['photos', 'model', 'row']);
      expect(webCache.revalidate).toHaveBeenCalledWith(CACHE_TAGS.products, CACHE_TAGS.gallery);
    });
  });
});
