import type { ProductAdminSummaryDto } from '@cva/shared';
import { describe, expect, it } from 'vitest';
import {
  countByStatusFilter,
  DEFAULT_FILTERS,
  filterProducts,
  getProductCategories,
  hasActiveFilters,
  parseProductFilters,
  productsHref,
  sortProducts,
} from './product-filters';

const living = { id: 'c1', name: 'Living', slug: 'living' };
const comedor = { id: 'c2', name: 'Comedor', slug: 'comedor' };

function product(id: string, overrides: Partial<ProductAdminSummaryDto> = {}): ProductAdminSummaryDto {
  return {
    id,
    name: `Mueble ${id}`,
    slug: id,
    category: living,
    price: null,
    coverUrl: 'https://example.com/cover.webp',
    has3d: true,
    woods: [],
    featured: false,
    status: 'published',
    modelStatus: 'ready',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

const items = [
  product('sillon', { name: 'Sillón', updatedAt: '2026-01-02T00:00:00.000Z' }),
  product('mesa', { name: 'Mesa', category: comedor, status: 'draft', coverUrl: null }),
  product('banco', { name: 'Banco', status: 'hidden', has3d: false, modelStatus: null }),
  product('silla', { name: 'Silla', category: comedor, has3d: false, modelStatus: 'error' }),
];

const ids = (list: ProductAdminSummaryDto[]) => list.map((item) => item.id);
const filtered = (overrides: Partial<typeof DEFAULT_FILTERS>) =>
  ids(filterProducts(items, { ...DEFAULT_FILTERS, ...overrides }));

describe('product filters', () => {
  it('parses the URL and ignores unknown values', () => {
    expect(parseProductFilters(new URLSearchParams('q=mesa&estado=borrador&falta=sin-foto&orden=nombre'))).toEqual({
      q: 'mesa',
      estado: 'borrador',
      categoria: '',
      falta: 'sin-foto',
      orden: 'nombre',
    });
    expect(parseProductFilters(new URLSearchParams('estado=x&falta=y&orden=z&otro=1'))).toEqual(DEFAULT_FILTERS);
  });

  it('builds addresses without default values', () => {
    expect(productsHref(DEFAULT_FILTERS)).toBe('/admin/productos');
    expect(productsHref({ estado: 'publicado', categoria: 'living' })).toBe(
      '/admin/productos?estado=publicado&categoria=living',
    );
  });

  it('searches names and categories ignoring accents and case', () => {
    expect(filtered({ q: 'SILLON' })).toEqual(['sillon']);
    expect(filtered({ q: 'comedor' })).toEqual(['mesa', 'silla']);
  });

  it('filters by status, category and what is missing', () => {
    expect(filtered({ estado: 'oculto' })).toEqual(['banco']);
    expect(filtered({ categoria: 'comedor', estado: 'borrador' })).toEqual(['mesa']);
    expect(filtered({ falta: 'sin-foto' })).toEqual(['mesa']);
    expect(filtered({ falta: 'sin-modelo' })).toEqual(['banco']);
    expect(filtered({ falta: 'con-error' })).toEqual(['silla']);
    expect(filtered({ falta: 'con-modelo' })).toEqual(['sillon', 'mesa']);
  });

  it('sorts without mutating the list', () => {
    expect(ids(sortProducts(items, 'cambios'))[0]).toBe('sillon');
    expect(ids(sortProducts(items, 'nombre'))).toEqual(['banco', 'mesa', 'silla', 'sillon']);
    expect(ids(sortProducts(items, 'categoria'))).toEqual(['mesa', 'silla', 'banco', 'sillon']);
    expect(ids(items)).toEqual(['sillon', 'mesa', 'banco', 'silla']);
  });

  it('counts each status within the other filters', () => {
    expect(countByStatusFilter(items, { ...DEFAULT_FILTERS, estado: 'oculto', categoria: 'comedor' })).toEqual({
      todos: 2,
      publicado: 1,
      borrador: 1,
      oculto: 0,
    });
  });

  it('lists each category once, by name', () => {
    expect(getProductCategories(items)).toEqual([comedor, living]);
  });

  it('does not treat the sort order as a filter', () => {
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, orden: 'nombre' })).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, q: 'mesa' })).toBe(true);
  });
});
