import type { ProductSummaryDto } from '@cva/shared';
import { describe, expect, it } from 'vitest';
import { selectHomeProducts } from '@/modules/catalog/utils/home-selection';
import { insertDraft, sceneReason } from '../scene';

const product = (id: string, overrides: Partial<ProductSummaryDto> = {}): ProductSummaryDto => ({
  id,
  name: id,
  slug: id,
  category: { id: 'c1', name: 'Living', slug: 'living' },
  price: null,
  coverUrl: null,
  has3d: false,
  woods: [],
  featured: false,
  status: 'published',
  ...overrides,
});

const ids = (products: ProductSummaryDto[]) => products.map((item) => item.id);

describe('selectHomeProducts', () => {
  it('uses the featured products, with 3D first in the carousel only', () => {
    const products = [product('a', { featured: true }), product('b', { featured: true, has3d: true }), product('c')];
    const result = selectHomeProducts(products);
    expect(ids(result.hero)).toEqual(['b', 'a']);
    expect(ids(result.highlights)).toEqual(['a', 'b']);
    expect(result.showsFeatured).toBe(true);
  });

  it('falls back to the newest products and caps both lists', () => {
    const result = selectHomeProducts(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => product(id)));
    expect(ids(result.hero)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(ids(result.highlights)).toEqual(['a', 'b', 'c', 'd']);
    expect(result.showsFeatured).toBe(false);
  });
});

describe('insertDraft', () => {
  const published = [
    product('f1', { featured: true }),
    product('f2', { featured: true }),
    product('n1'),
    product('n2'),
  ];

  it('puts a new product first within its group', () => {
    expect(ids(insertDraft(published, product('x'), []))).toEqual(['f1', 'f2', 'x', 'n1', 'n2']);
    expect(ids(insertDraft(published, product('x', { featured: true }), []))).toEqual(['x', 'f1', 'f2', 'n1', 'n2']);
  });

  it('keeps newer products before an older one and replaces its published copy', () => {
    const draft = product('n1', { name: 'Editado', featured: true });
    const result = insertDraft(published, draft, ['f1', 'n2']);
    expect(ids(result)).toEqual(['f1', 'n1', 'f2', 'n2']);
    expect(result[1].name).toBe('Editado');
  });

  it('goes last when everything is newer', () => {
    expect(ids(insertDraft(published, product('x'), ['n1', 'n2']))).toEqual(['f1', 'f2', 'n1', 'n2', 'x']);
  });
});

describe('sceneReason', () => {
  const featured = ['a', 'b', 'c', 'd', 'e'].map((id) => product(id, { featured: true }));

  it('asks to feature a product left out by featured ones', () => {
    const draft = product('x');
    const products = insertDraft(featured, draft, []);
    expect(sceneReason('portada', products, draft)).toBe('not-featured');
    expect(sceneReason('destacados', products, draft)).toBe('not-featured');
    expect(sceneReason('catalogo', products, draft)).toBeNull();
    expect(sceneReason('ficha', products, draft)).toBeNull();
  });

  it('reports when other featured products come first', () => {
    const draft = product('x', { featured: true });
    const products = insertDraft(featured, draft, ['a', 'b', 'c', 'd', 'e']);
    expect(sceneReason('destacados', products, draft)).toBe('crowded-featured');
  });

  it('reports products beyond the first catalog page', () => {
    const many = Array.from({ length: 30 }, (_, index) => product(`p${index}`));
    const draft = product('x');
    const products = insertDraft(
      many,
      draft,
      many.map((item) => item.id),
    );
    expect(sceneReason('catalogo', products, draft)).toBe('next-page');
    expect(sceneReason('portada', products, draft)).toBe('crowded-new');
  });
});
