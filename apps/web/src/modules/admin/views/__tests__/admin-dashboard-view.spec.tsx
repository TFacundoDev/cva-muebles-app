import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth as mockUseAuth, useApiData as mockUseApiData } from '@/test/auth-context.mock';
import { AdminDashboardView } from '../admin-dashboard-view';

vi.mock('@/shared/auth/auth-context', async () => (await import('@/test/auth-context.mock')).authContextMock);

const PRODUCTS = '/admin/products?pageSize=100';
const GALLERY = '/admin/gallery?status=pending&pageSize=60';
const COUNTS = '/admin/gallery/counts';
const SETTINGS = '/settings/public';

const completeProduct = {
  id: 'p1',
  name: 'Mesa Roble',
  category: { id: 'c1', name: 'Mesas', slug: 'mesas' },
  coverUrl: 'https://example.com/cover.webp',
  has3d: true,
  featured: false,
  status: 'published',
  modelStatus: 'ready',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const post = { id: 'g1', authorName: 'Lucía', imageUrl: 'https://example.com/photo.webp' };

const page = <T,>(items: T[]) => ({ items, total: items.length, page: 1, pageSize: 100 });

function mockSources({
  data = {},
  errors = {},
}: {
  data?: Record<string, unknown>;
  errors?: Record<string, string>;
} = {}) {
  const sources: Record<string, unknown> = {
    [PRODUCTS]: page([completeProduct]),
    [GALLERY]: page([]),
    [COUNTS]: { pending: 0 },
    [SETTINGS]: { whatsappNumber: '5493794123456', address: 'Av. 3 de Abril', hours: 'Lunes a sábado' },
    '/categories': [],
    ...data,
  };
  const reload = vi.fn();
  mockUseApiData.mockImplementation((path: string) => ({
    data: path in errors ? null : sources[path],
    error: errors[path] ?? null,
    loading: false,
    reload,
    setData: vi.fn(),
  }));
}

describe('AdminDashboardView', () => {
  const patch = vi.fn();

  beforeEach(() => {
    patch.mockReset().mockResolvedValue({});
    mockUseApiData.mockReset();
    mockUseAuth.mockReturnValue({ api: { patch } });
  });

  it('shows the four number cards with their destinations', () => {
    mockSources({ data: { [COUNTS]: { pending: 3 } } });

    render(<AdminDashboardView />);

    expect(screen.getByRole('link', { name: /1\s*Publicados/ })).toHaveAttribute('href', '/admin/productos?estado=publicado');
    expect(screen.getByRole('link', { name: /0\s*Borradores$/ })).toHaveAttribute('href', '/admin/productos?estado=borrador');
    expect(screen.getByRole('link', { name: /1\s*Con modelo 3D/ })).toHaveAttribute('href', '/admin/productos?falta=con-modelo');
    expect(screen.getByRole('link', { name: /3\s*Fotos por revisar/ })).toHaveAttribute('href', '/admin/galeria');
  });

  it('does not request registered users', () => {
    mockSources();

    render(<AdminDashboardView />);

    expect(mockUseApiData).not.toHaveBeenCalledWith('/admin/users');
  });

  it('labels unpublished products in the latest changes', () => {
    mockSources({ data: { [PRODUCTS]: page([{ ...completeProduct, status: 'draft' }]) } });

    render(<AdminDashboardView />);

    const recent = screen.getByRole('heading', { name: 'Últimos cambios' }).closest('section') as HTMLElement;
    expect(within(recent).getByText('Borrador')).toBeInTheDocument();
  });

  it('hides the showroom arrows when every card fits', () => {
    mockSources();

    render(<AdminDashboardView />);

    expect(screen.queryByRole('button', { name: 'Ver más muebles' })).not.toBeInTheDocument();
  });

  it('scrolls the showroom with arrows when it overflows', async () => {
    const user = userEvent.setup();
    const clientWidth = vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(300);
    const scrollWidth = vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(900);
    mockSources();

    try {
      render(<AdminDashboardView />);
      const scrollBy = vi.fn();
      Object.defineProperty(within(screen.getByRole('region', { name: 'Vidriera' })).getByRole('list'), 'scrollBy', {
        value: scrollBy,
      });

      expect(screen.getByRole('button', { name: 'Ver muebles anteriores' })).toBeDisabled();
      await user.click(screen.getByRole('button', { name: 'Ver más muebles' }));
      expect(scrollBy).toHaveBeenCalledWith({ left: 240 });
    } finally {
      clientWidth.mockRestore();
      scrollWidth.mockRestore();
    }
  });

  it('approves a pending photo through the moderation endpoint', async () => {
    const user = userEvent.setup();
    mockSources({ data: { [GALLERY]: page([post]), [COUNTS]: { pending: 1 } } });

    render(<AdminDashboardView />);
    await user.click(screen.getByRole('button', { name: 'Aprobar foto de Lucía' }));

    await waitFor(() => {
      expect(patch).toHaveBeenCalledWith('/admin/gallery/g1', { status: 'approved' });
    });
  });

  it('surfaces a moderation failure in the page', async () => {
    const user = userEvent.setup();
    patch.mockRejectedValue(new Error('boom'));
    mockSources({ data: { [GALLERY]: page([post]), [COUNTS]: { pending: 1 } } });

    render(<AdminDashboardView />);
    await user.click(screen.getByRole('button', { name: 'Rechazar foto de Lucía' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('shows the empty states when there is nothing to do', () => {
    mockSources();

    render(<AdminDashboardView />);

    expect(screen.getByText('Estás al día')).toBeInTheDocument();
    expect(screen.getByText('Todo completo')).toBeInTheDocument();
  });

  it('does not report failed sources as done', () => {
    mockSources({ errors: { [GALLERY]: 'Sin conexión', [SETTINGS]: 'Sin conexión' } });

    render(<AdminDashboardView />);

    expect(screen.queryByText('Estás al día')).not.toBeInTheDocument();
    expect(screen.queryByText('Todo completo')).not.toBeInTheDocument();
    expect(screen.getAllByRole('alert')).toHaveLength(2);
    expect(screen.getByRole('region', { name: 'Vidriera' })).toBeInTheDocument();
  });

  it('keeps the other sections when products fail, showing dashes instead of zeros', () => {
    mockSources({ errors: { [PRODUCTS]: 'Sin conexión' } });

    render(<AdminDashboardView />);

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudieron cargar los productos');
    expect(screen.getByRole('link', { name: /—\s*Publicados/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /—\s*Con modelo 3D/ })).toBeInTheDocument();
    expect(screen.getByText('Estás al día')).toBeInTheDocument();
    expect(screen.queryByText('Todo completo')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Vidriera' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Por categoría' })).not.toBeInTheDocument();
  });

  it('links a task straight to the only affected product', () => {
    mockSources({ data: { [PRODUCTS]: page([{ ...completeProduct, status: 'draft' }]) } });

    render(<AdminDashboardView />);

    expect(screen.getByRole('link', { name: /Borradores por publicar/ })).toHaveAttribute(
      'href',
      '/admin/productos/p1',
    );
  });
});
