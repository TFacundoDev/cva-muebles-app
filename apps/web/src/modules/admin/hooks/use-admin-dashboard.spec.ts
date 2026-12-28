import type { CategoryDto, ProductAdminSummaryDto, StoreSettings } from '@cva/shared';
import { describe, expect, it } from 'vitest';
import {
  getCategoryBreakdown,
  getDashboardStats,
  getDashboardTasks,
  getRecentProducts,
  getShowcaseProducts,
  getStatusCounts,
} from './use-admin-dashboard';

const category: CategoryDto = { id: 'c1', name: 'Mesas', slug: 'mesas', sortOrder: 1 };

function product(id: string, overrides: Partial<ProductAdminSummaryDto> = {}): ProductAdminSummaryDto {
  return {
    id,
    name: `Mueble ${id}`,
    slug: id,
    category,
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

const settings: StoreSettings = {
  storeName: 'CVA Muebles',
  tagline: '',
  whatsappNumber: '5493794123456',
  whatsappMessage: '',
  address: 'Av. 3 de Abril 1200',
  city: 'Corrientes',
  hours: 'Lunes a sábado',
  mapEmbedUrl: '',
  mapLink: '',
  aboutTitle: '',
  aboutText: '',
};

describe('dashboard derivations', () => {
  it('counts products by status', () => {
    const items = [product('a'), product('b', { status: 'draft' }), product('c', { status: 'draft' })];

    expect(getStatusCounts(items)).toEqual({ published: 1, draft: 2, hidden: 0 });
  });

  it('builds the number cards with their destinations', () => {
    const items = [product('a'), product('b', { status: 'draft', has3d: false })];

    const stats = getDashboardStats(items, 3);

    expect(stats.map(({ label, value, href }) => [label, value, href])).toEqual([
      ['Publicados', 1, '/admin/productos?estado=publicado'],
      ['Borradores', 1, '/admin/productos?estado=borrador'],
      ['Con modelo 3D', 1, '/admin/productos?falta=con-modelo'],
      ['Fotos por revisar', 3, '/admin/galeria'],
    ]);
  });

  it('leaves card values empty for unavailable sources', () => {
    expect(getDashboardStats(null, null).map((stat) => stat.value)).toEqual([null, null, null, null]);
  });

  it('showcases at most 12 published products, featured first', () => {
    const items = [
      ...Array.from({ length: 13 }, (_, index) => product(`p${index}`)),
      product('draft', { status: 'draft', featured: true }),
      product('star', { featured: true }),
    ];

    const showcase = getShowcaseProducts(items);

    expect(showcase).toHaveLength(12);
    expect(showcase[0]?.id).toBe('star');
    expect(showcase.map((item) => item.id)).not.toContain('draft');
  });

  it('returns the 5 most recently updated products', () => {
    const items = [1, 2, 3, 4, 5, 6].map((day) => product(`p${day}`, { updatedAt: `2026-01-0${day}T00:00:00.000Z` }));

    expect(getRecentProducts(items).map((item) => item.id)).toEqual(['p6', 'p5', 'p4', 'p3', 'p2']);
  });

  it('lists tasks in priority order and links a single affected product directly', () => {
    const items = [
      product('failed', { has3d: false, modelStatus: 'error' }),
      product('draft-1', { status: 'draft' }),
      product('draft-2', { status: 'draft' }),
      product('bare', { coverUrl: null, has3d: false, modelStatus: null }),
    ];

    const tasks = getDashboardTasks(items, { ...settings, whatsappNumber: '', address: '', hours: '' });

    expect(tasks.map(({ id, count, href }) => [id, count, href])).toEqual([
      ['model-errors', 1, '/admin/productos/failed'],
      ['drafts', 2, '/admin/productos?estado=borrador'],
      ['no-photo', 1, '/admin/productos/bare'],
      ['no-model', 1, '/admin/productos/bare'],
      ['whatsapp', null, '/admin/ajustes'],
      ['address', null, '/admin/ajustes'],
      ['hours', null, '/admin/ajustes'],
    ]);
  });

  it('adds no tasks for unavailable sources', () => {
    expect(getDashboardTasks(null, null)).toEqual([]);
  });

  it('keeps empty categories and sorts by product count', () => {
    const empty: CategoryDto = { id: 'c2', name: 'Sillas', slug: 'sillas', sortOrder: 0 };

    expect(getCategoryBreakdown([empty, category], [product('a')])).toEqual([
      { id: 'c1', name: 'Mesas', count: 1, percent: 100 },
      { id: 'c2', name: 'Sillas', count: 0, percent: 0 },
    ]);
  });
});
