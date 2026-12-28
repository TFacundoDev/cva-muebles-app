import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminProductsView } from './admin-products-view';

const mockUseAuth = vi.fn();
const mockUseApiData = vi.fn();
const replace = vi.spyOn(window.history, 'replaceState').mockImplementation(() => undefined);
let query = '';

vi.mock('@/shared/auth/auth-context', () => ({
  useAuth: () => mockUseAuth(),
  useApiData: (path: string | null) => mockUseApiData(path),
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(query),
}));

const product = (id: string, name: string, status: string) => ({
  id,
  name,
  slug: id,
  category: { id: 'c1', name: 'Living', slug: 'living' },
  price: null,
  coverUrl: null,
  has3d: false,
  woods: [],
  featured: false,
  status,
  modelStatus: null,
  updatedAt: '2026-01-01T00:00:00.000Z',
});

const items = [product('p1', 'Sillón Algarrobo', 'published'), product('p2', 'Mesa Roble', 'draft')];

// Both the table and the phone cards are in the DOM; CSS shows one of them.
const table = () => within(screen.getByRole('table'));

describe('AdminProductsView', () => {
  const del = vi.fn();

  beforeEach(() => {
    query = '';
    replace.mockClear();
    del.mockReset().mockResolvedValue(undefined);
    mockUseAuth.mockReturnValue({ api: { patch: vi.fn(), del } });
    mockUseApiData.mockReturnValue({
      data: { items, total: items.length, page: 1, pageSize: 100 },
      error: null,
      loading: false,
      reload: vi.fn(),
    });
  });

  it('filters while typing, without accents, and writes the URL', async () => {
    const user = userEvent.setup();
    render(<AdminProductsView />);

    await user.type(screen.getByRole('searchbox', { name: 'Buscar producto' }), 'sillon');

    expect(table().getByRole('link', { name: 'Sillón Algarrobo' })).toBeInTheDocument();
    expect(table().queryByRole('link', { name: 'Mesa Roble' })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('1 producto');
    await waitFor(() => expect(replace).toHaveBeenLastCalledWith(null, '', '/admin/productos?q=sillon'));
  });

  it('filters with the status chips', async () => {
    const user = userEvent.setup();
    render(<AdminProductsView />);

    await user.click(screen.getByRole('button', { name: /Borradores\s*1/ }));

    expect(table().queryByRole('link', { name: 'Sillón Algarrobo' })).not.toBeInTheDocument();
    expect(table().getByRole('link', { name: 'Mesa Roble' })).toBeInTheDocument();
    expect(replace).toHaveBeenCalledWith(null, '', '/admin/productos?estado=borrador');
  });

  it('preselects filters from the URL and follows later navigation', () => {
    query = 'estado=publicado&orden=nombre';
    const { rerender } = render(<AdminProductsView />);

    expect(screen.getByRole('button', { name: /Publicados/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('combobox', { name: 'Orden' })).toHaveValue('nombre');
    expect(table().queryByRole('link', { name: 'Mesa Roble' })).not.toBeInTheDocument();

    query = '';
    rerender(<AdminProductsView />);

    expect(table().getByRole('link', { name: 'Mesa Roble' })).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it('clears the filters from the no-matches state', async () => {
    const user = userEvent.setup();
    query = 'q=zzz';
    render(<AdminProductsView />);

    expect(screen.getByText('No hay productos con esos filtros.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }));

    expect(table().getByRole('link', { name: 'Mesa Roble' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Limpiar filtros' })).not.toBeInTheDocument();
    expect(replace).toHaveBeenCalledWith(null, '', '/admin/productos');
  });

  it('offers the store link only for published products', () => {
    render(<AdminProductsView />);

    expect(table().getAllByRole('link', { name: 'Ver en la tienda' })).toHaveLength(1);
    expect(table().getByRole('link', { name: 'Ver en la tienda' })).toHaveAttribute('href', '/muebles/living/p1');
  });

  it('asks for confirmation before deleting', async () => {
    const user = userEvent.setup();
    render(<AdminProductsView />);
    const row = table().getByRole('link', { name: 'Mesa Roble' }).closest('tr') as HTMLElement;

    await user.click(within(row).getByRole('button', { name: 'Borrar' }));
    expect(del).not.toHaveBeenCalled();
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Borrar' }));

    expect(del).toHaveBeenCalledWith('/admin/products/p2');
  });
});
