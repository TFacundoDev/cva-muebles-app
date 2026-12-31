import { NotFoundException } from '@nestjs/common';
import type { ProductSummaryDto } from '@cva/shared';
import { FavoritesService } from '../favorites.service.js';

function makeProduct(id: string): ProductSummaryDto {
  return {
    id,
    name: `Producto ${id}`,
    slug: `producto-${id}`,
    category: { id: 'cat-1', name: 'Mesas', slug: 'mesas' },
    price: 1000,
    coverUrl: null,
    has3d: false,
    woods: ['Algarrobo'],
    featured: false,
    status: 'published',
  };
}

function setup() {
  const repository = {
    listProductIdsByUser: vi.fn(),
    upsert: vi.fn().mockResolvedValue(undefined),
    remove: vi.fn().mockResolvedValue(undefined),
  };
  const products = {
    findPublishedSummariesByIds: vi.fn(),
    isPublished: vi.fn(),
  };
  const service = new FavoritesService(repository as never, products as never);
  return { service, repository, products };
}

describe('FavoritesService', () => {
  it('list preserva el orden de creación desc y excluye productos no publicados de items y productIds', async () => {
    const { service, repository, products } = setup();
    repository.listProductIdsByUser.mockResolvedValue(['p3', 'p-draft', 'p1']);
    products.findPublishedSummariesByIds.mockResolvedValue([makeProduct('p1'), makeProduct('p3')]);

    const result = await service.list('u-1');

    expect(result.productIds).toEqual(['p3', 'p1']);
    expect(result.items.map((item) => item.id)).toEqual(['p3', 'p1']);
  });

  it('add lanza NotFoundException si el producto no existe o no está publicado', async () => {
    const { service, repository, products } = setup();
    products.isPublished.mockResolvedValue(false);

    await expect(service.add('u-1', 'p-missing')).rejects.toThrow(NotFoundException);
    expect(repository.upsert).not.toHaveBeenCalled();
  });

  it('add guarda el favorito si el producto está publicado', async () => {
    const { service, repository, products } = setup();
    products.isPublished.mockResolvedValue(true);

    const result = await service.add('u-1', 'p1');

    expect(repository.upsert).toHaveBeenCalledWith('u-1', 'p1');
    expect(result).toEqual({ ok: true, productId: 'p1' });
  });

  it('remove es idempotente y devuelve ok', async () => {
    const { service, repository } = setup();

    const result = await service.remove('u-1', 'p-inexistente');

    expect(repository.remove).toHaveBeenCalledWith('u-1', 'p-inexistente');
    expect(result).toEqual({ ok: true, productId: 'p-inexistente' });
  });
});
