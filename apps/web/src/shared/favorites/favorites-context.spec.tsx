import type { FavoritesListDto, ProductSummaryDto } from '@cva/shared';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Api } from '@/shared/api/browser-client';
import { FavoritesProvider, PENDING_FAVORITE_KEY, useFavorites } from './favorites-context';

const mockUseOptionalAuth = vi.fn();

vi.mock('@/shared/auth/auth-context', () => ({
  useOptionalAuth: () => mockUseOptionalAuth(),
}));

const sampleProduct: ProductSummaryDto = {
  id: 'prod-1',
  name: 'Mesa Algarrobo',
  slug: 'mesa-algarrobo',
  category: { id: 'cat-1', name: 'Mesas', slug: 'mesas' },
  price: 250000,
  coverUrl: null,
  has3d: false,
  woods: ['Algarrobo'],
  featured: false,
  status: 'published',
};

function createMockApi(): Api {
  return {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    del: vi.fn(),
    upload: vi.fn(),
  };
}

function Probe() {
  const { count, items, isFavorite, toggle } = useFavorites();
  return (
    <div>
      <span data-testid="count">{count}</span>
      <span data-testid="is-fav-1">{String(isFavorite('prod-1'))}</span>
      <span data-testid="names">{items.map((item) => item.name).join(',')}</span>
      <button type="button" onClick={() => void toggle('prod-1')}>
        Toggle 1
      </button>
    </div>
  );
}

describe('FavoritesProvider', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    mockUseOptionalAuth.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('makes zero API calls for guests', async () => {
    const api = createMockApi();
    mockUseOptionalAuth.mockReturnValue({ status: 'guest', me: null, api });

    render(
      <FavoritesProvider>
        <Probe />
      </FavoritesProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('count')).toHaveTextContent('0');
    });
    expect(api.get).not.toHaveBeenCalled();
    expect(api.put).not.toHaveBeenCalled();
    expect(api.del).not.toHaveBeenCalled();
  });

  it('loads favorites once when user is authenticated', async () => {
    const api = createMockApi();
    const list: FavoritesListDto = { productIds: ['prod-1'], items: [sampleProduct] };
    vi.mocked(api.get).mockResolvedValue(list);
    mockUseOptionalAuth.mockReturnValue({ status: 'user', me: { id: 'u1' }, api });

    render(
      <FavoritesProvider>
        <Probe />
      </FavoritesProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('count')).toHaveTextContent('1');
    });
    expect(screen.getByTestId('is-fav-1')).toHaveTextContent('true');
    expect(screen.getByTestId('names')).toHaveTextContent('Mesa Algarrobo');
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(api.get).toHaveBeenCalledWith('/me/favorites');
  });

  it('auto-adds a pending favorite stored in sessionStorage on login', async () => {
    window.sessionStorage.setItem(PENDING_FAVORITE_KEY, 'prod-1');
    const api = createMockApi();
    vi.mocked(api.get)
      .mockResolvedValueOnce({ productIds: [], items: [] })
      .mockResolvedValueOnce({ productIds: ['prod-1'], items: [sampleProduct] });
    vi.mocked(api.put).mockResolvedValue({ ok: true, productId: 'prod-1' });
    mockUseOptionalAuth.mockReturnValue({ status: 'user', me: { id: 'u1' }, api });

    render(
      <FavoritesProvider>
        <Probe />
      </FavoritesProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('count')).toHaveTextContent('1');
    });
    expect(api.put).toHaveBeenCalledWith('/me/favorites/prod-1', {});
    expect(window.sessionStorage.getItem(PENDING_FAVORITE_KEY)).toBeNull();
  });

  it('performs optimistic toggle and rolls back on failure', async () => {
    const user = userEvent.setup();
    const api = createMockApi();
    vi.mocked(api.get).mockResolvedValue({ productIds: ['prod-1'], items: [sampleProduct] });

    let rejectDelete: ((reason?: unknown) => void) | undefined;
    vi.mocked(api.del).mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          rejectDelete = reject;
        }),
    );
    mockUseOptionalAuth.mockReturnValue({ status: 'user', me: { id: 'u1' }, api });

    render(
      <FavoritesProvider>
        <Probe />
      </FavoritesProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('is-fav-1')).toHaveTextContent('true');
    });

    await user.click(screen.getByRole('button', { name: 'Toggle 1' }));

    // Optimistic removal while DELETE is in flight.
    expect(screen.getByTestId('is-fav-1')).toHaveTextContent('false');
    expect(screen.getByTestId('count')).toHaveTextContent('0');

    rejectDelete?.(new Error('network error'));

    // Rolls back after failure.
    await waitFor(() => {
      expect(screen.getByTestId('is-fav-1')).toHaveTextContent('true');
      expect(screen.getByTestId('count')).toHaveTextContent('1');
    });
  });
});
