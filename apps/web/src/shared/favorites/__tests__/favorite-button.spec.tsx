import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useOptionalAuth as mockUseOptionalAuth } from '@/test/auth-context.mock';
import { FavoriteButton } from '../favorite-button';
import { PENDING_FAVORITE_KEY } from '../favorites-context';

const mockPush = vi.fn();
const mockUseOptionalFavorites = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => '/muebles/mesas',
}));

vi.mock('@/shared/auth/auth-context', async () => (await import('@/test/auth-context.mock')).authContextMock);

vi.mock('../favorites-context', async () => {
  const actual = await vi.importActual<typeof import('../favorites-context')>('../favorites-context');
  return {
    ...actual,
    useOptionalFavorites: () => mockUseOptionalFavorites(),
  };
});

describe('FavoriteButton', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    mockPush.mockReset();
    mockUseOptionalAuth.mockReset();
    mockUseOptionalFavorites.mockReset();
  });

  it('saves pending favorite and redirects guest to /ingresar?next=...', async () => {
    const user = userEvent.setup();
    const toggle = vi.fn();
    mockUseOptionalAuth.mockReturnValue({ status: 'guest' });
    mockUseOptionalFavorites.mockReturnValue({ isFavorite: () => false, toggle });

    render(<FavoriteButton productId="prod-42" productName="Mesa Algarrobo" />);

    await user.click(screen.getByRole('button', { name: /guardar mesa algarrobo en favoritos/i }));

    expect(window.sessionStorage.getItem(PENDING_FAVORITE_KEY)).toBe('prod-42');
    expect(mockPush).toHaveBeenCalledWith('/ingresar?next=%2Fmuebles%2Fmesas');
    expect(toggle).not.toHaveBeenCalled();
  });

  it('calls toggle for authenticated users and reflects pressed state', async () => {
    const user = userEvent.setup();
    const toggle = vi.fn();
    mockUseOptionalAuth.mockReturnValue({ status: 'user' });
    mockUseOptionalFavorites.mockReturnValue({ isFavorite: () => true, toggle });

    render(<FavoriteButton productId="prod-42" productName="Mesa Algarrobo" variant="inline" />);

    const button = screen.getByRole('button', { name: /quitar mesa algarrobo de favoritos/i });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    await user.click(button);

    expect(toggle).toHaveBeenCalledWith('prod-42');
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('stops click propagation so parent card links do not fire', async () => {
    const user = userEvent.setup();
    const parentClick = vi.fn();
    const toggle = vi.fn();
    mockUseOptionalAuth.mockReturnValue({ status: 'user' });
    mockUseOptionalFavorites.mockReturnValue({ isFavorite: () => false, toggle });

    render(
      <a
        href="/muebles/mesas/mesa-algarrobo"
        onClick={(e) => {
          e.preventDefault();
          parentClick();
        }}
      >
        <FavoriteButton productId="prod-42" productName="Mesa Algarrobo" />
      </a>,
    );

    await user.click(screen.getByRole('button', { name: /guardar mesa algarrobo en favoritos/i }));

    expect(toggle).toHaveBeenCalledWith('prod-42');
    expect(parentClick).not.toHaveBeenCalled();
  });
});
