import { CACHE_TAGS } from '@cva/shared';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { CategoriesService } from '../categories.service.js';

const MESAS = { id: 'cat-1', name: 'Mesas', slug: 'mesas', sortOrder: 0, createdAt: new Date() };
const SILLAS = { id: 'cat-2', name: 'Sillas', slug: 'sillas', sortOrder: 1, createdAt: new Date() };
const MESAS_DTO = { id: 'cat-1', name: 'Mesas', slug: 'mesas', sortOrder: 0 };
const SILLAS_DTO = { id: 'cat-2', name: 'Sillas', slug: 'sillas', sortOrder: 1 };

function setup(stored: (typeof MESAS)[] = [MESAS, SILLAS]) {
  const repository = {
    list: vi.fn(async () => stored),
    findBySlug: vi.fn(async (slug: string) => stored.find((row) => row.slug === slug) ?? null),
    findById: vi.fn(async (id: string) => stored.find((row) => row.id === id) ?? null),
    findByIds: vi.fn(async (ids: string[]) => stored.filter((row) => ids.includes(row.id))),
    create: vi.fn(async (data: { name: string; slug: string; sortOrder: number }) => ({ id: 'cat-new', ...data })),
    update: vi.fn(async (id: string, data: Record<string, unknown>) => ({ ...MESAS, id, ...data })),
    delete: vi.fn(async (_id: string) => undefined),
  };
  const webCache = { revalidate: vi.fn() };
  return { service: new CategoriesService(repository as never, webCache as never), repository, webCache };
}

describe('CategoriesService', () => {
  it('lista las categorías sin campos internos', async () => {
    await expect(setup().service.list()).resolves.toEqual([MESAS_DTO, SILLAS_DTO]);
  });

  it('busca por dirección y devuelve nulo si no existe', async () => {
    const { service } = setup();

    await expect(service.findBySlug('sillas')).resolves.toEqual(SILLAS_DTO);
    await expect(service.findBySlug('camas')).resolves.toBeNull();
  });

  it('carga varias por id sin repetir la consulta', async () => {
    const { service, repository } = setup();

    const found = await service.findByIds(['cat-2', 'cat-2']);

    expect([...found]).toEqual([['cat-2', SILLAS_DTO]]);
    expect(repository.findByIds).toHaveBeenCalledWith(['cat-2']);
  });

  it('no consulta nada con una lista de ids vacía', async () => {
    const { service, repository } = setup();

    await expect(service.findByIds([])).resolves.toEqual(new Map());

    expect(repository.findByIds).not.toHaveBeenCalled();
  });

  it('devuelve la categoría pedida y avisa si no existe', async () => {
    const { service } = setup();

    await expect(service.getOrFail('cat-1')).resolves.toEqual(MESAS_DTO);
    await expect(service.getOrFail('cat-9')).rejects.toThrow(NotFoundException);
    await expect(service.getOrFail('cat-9')).rejects.toThrow('La categoría no existe');
  });

  describe('al crear', () => {
    it('arma la dirección desde el nombre, la ubica al final y actualiza la web', async () => {
      const { service, webCache } = setup();

      await expect(service.create({ name: 'Sillón Niño' })).resolves.toEqual({
        id: 'cat-new',
        name: 'Sillón Niño',
        slug: 'sillon-nino',
        sortOrder: 2,
      });

      expect(webCache.revalidate).toHaveBeenCalledWith(CACHE_TAGS.categories);
    });

    it('respeta un orden 0 indicado a mano', async () => {
      await expect(setup().service.create({ name: 'Camas', sortOrder: 0 })).resolves.toMatchObject({ sortOrder: 0 });
    });

    it.each([
      [
        'el nombre no sirve para armar la dirección',
        '¡¡!!',
        'El nombre no sirve para armar la dirección de la categoría',
      ],
      ['ya existe una con ese nombre', 'Mesas', 'Ya hay una categoría con ese nombre'],
    ])('la rechaza si %s', async (_, name, message) => {
      const { service, repository, webCache } = setup();

      const result = service.create({ name });

      await expect(result).rejects.toThrow(ConflictException);
      await expect(result).rejects.toThrow(message);
      expect(repository.create).not.toHaveBeenCalled();
      expect(webCache.revalidate).not.toHaveBeenCalled();
    });
  });

  describe('al editar', () => {
    it('avisa si la categoría no existe', async () => {
      const { service, repository } = setup();

      await expect(service.update('cat-9', { name: 'Camas' })).rejects.toThrow(NotFoundException);

      expect(repository.update).not.toHaveBeenCalled();
    });

    it('rechaza la dirección de otra categoría', async () => {
      const { service, repository, webCache } = setup();

      const result = service.update('cat-1', { slug: 'sillas' });

      await expect(result).rejects.toThrow(ConflictException);
      await expect(result).rejects.toThrow('Esa dirección ya la usa otra categoría');
      expect(repository.update).not.toHaveBeenCalled();
      expect(webCache.revalidate).not.toHaveBeenCalled();
    });

    it('permite conservar la propia dirección y actualiza categorías y productos', async () => {
      const { service, webCache } = setup();

      await expect(service.update('cat-1', { slug: 'mesas', name: 'Mesas ratonas' })).resolves.toEqual({
        ...MESAS_DTO,
        name: 'Mesas ratonas',
      });

      expect(webCache.revalidate).toHaveBeenCalledWith(CACHE_TAGS.categories, CACHE_TAGS.products);
    });
  });

  describe('al borrar', () => {
    it('la borra y actualiza la web', async () => {
      const { service, repository, webCache } = setup();

      await service.delete('cat-1');

      expect(repository.delete).toHaveBeenCalledWith('cat-1');
      expect(webCache.revalidate).toHaveBeenCalledWith(CACHE_TAGS.categories);
    });

    it('avisa si la categoría no existe', async () => {
      const { service, repository } = setup();

      await expect(service.delete('cat-9')).rejects.toThrow(NotFoundException);

      expect(repository.delete).not.toHaveBeenCalled();
    });

    it('explica que tiene productos y no actualiza la web', async () => {
      const { service, repository, webCache } = setup();
      repository.delete.mockRejectedValue(Object.assign(new Error('fk'), { code: 'P2003' }));

      const result = service.delete('cat-1');

      await expect(result).rejects.toThrow(ConflictException);
      await expect(result).rejects.toThrow('La categoría tiene productos. Movelos o borralos primero');
      expect(webCache.revalidate).not.toHaveBeenCalled();
    });

    it('deja pasar cualquier otro error de la base', async () => {
      const { service, repository, webCache } = setup();
      const failure = new Error('base caída');
      repository.delete.mockRejectedValue(failure);

      await expect(service.delete('cat-1')).rejects.toBe(failure);

      expect(webCache.revalidate).not.toHaveBeenCalled();
    });
  });
});
