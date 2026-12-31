import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth as mockUseAuth, useApiData as mockUseApiData } from '@/test/auth-context.mock';
import { AdminShell } from '../admin-shell';

const mockReplace = vi.fn();
let pathname = '/admin';

vi.mock('@/shared/auth/auth-context', async () => (await import('@/test/auth-context.mock')).authContextMock);

vi.mock('next/navigation', () => ({
  usePathname: () => pathname,
  useRouter: () => ({ replace: mockReplace }),
}));

const signOut = vi.fn();
const owner = { email: 'dueno@example.com', displayName: 'Carlos', avatarUrl: null, role: 'owner' };

function renderShell() {
  render(
    <AdminShell>
      <p>Contenido</p>
    </AdminShell>,
  );
}

/** jsdom ignores Tailwind, so both navigations exist: the sidebar one and the bottom bar. */
function navs() {
  const [sidebar, bottomBar] = screen.getAllByRole('navigation', { name: 'Secciones del panel' });
  if (!sidebar || !bottomBar) throw new Error('Expected both navigations');
  return { sidebar: within(sidebar), bottomBar: within(bottomBar) };
}

describe('AdminShell', () => {
  beforeEach(() => {
    pathname = '/admin';
    signOut.mockReset();
    mockReplace.mockReset();
    mockUseAuth.mockReturnValue({ status: 'user', me: owner, signOut });
    mockUseApiData.mockReturnValue({ data: { pending: 0 }, reload: vi.fn() });
  });

  it('marks only the current section as active', () => {
    pathname = '/admin/productos/p1';

    renderShell();

    for (const nav of Object.values(navs())) {
      expect(nav.getByRole('link', { name: 'Productos' })).toHaveAttribute('aria-current', 'page');
      expect(nav.getByRole('link', { name: 'Resumen' })).not.toHaveAttribute('aria-current');
    }
  });

  it('shows the pending photos badge on the gallery entry', () => {
    mockUseApiData.mockReturnValue({ data: { pending: 3 }, reload: vi.fn() });

    renderShell();

    for (const nav of Object.values(navs())) {
      expect(nav.getByRole('link', { name: /Galería\s*3\s*pendientes/ })).toBeInTheDocument();
    }
  });

  it('opens the "Más" panel and closes it with Escape, returning focus to its button', async () => {
    const user = userEvent.setup();
    renderShell();
    const { bottomBar } = navs();
    const button = bottomBar.getByRole('button', { name: 'Más' });

    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(bottomBar.queryByRole('link', { name: 'Usuarios' })).not.toBeInTheDocument();

    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(bottomBar.getByRole('link', { name: 'Usuarios' })).toBeInTheDocument();
    await user.tab();
    await user.keyboard('{Escape}');

    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });

  it('closes the "Más" panel on an outside press', async () => {
    const user = userEvent.setup();
    renderShell();
    const button = navs().bottomBar.getByRole('button', { name: 'Más' });

    await user.click(button);
    await user.click(screen.getByText('Contenido'));

    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes the "Más" panel on navigation and marks it active on its pages', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<AdminShell>Contenido</AdminShell>);
    const button = navs().bottomBar.getByRole('button', { name: 'Más' });
    await user.click(button);

    pathname = '/admin/usuarios';
    rerender(<AdminShell>Contenido</AdminShell>);

    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveAttribute('aria-current', 'true');
  });

  it('redirects guests to the login', () => {
    mockUseAuth.mockReturnValue({ status: 'guest', me: null, signOut });

    renderShell();

    expect(mockReplace).toHaveBeenCalledWith('/admin/login');
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByText('Contenido')).not.toBeInTheDocument();
  });

  it('denies access to non-owners without listing sections, keeping sign out and the store link', async () => {
    const user = userEvent.setup();
    mockUseAuth.mockReturnValue({ status: 'user', me: { ...owner, role: 'customer' }, signOut });

    renderShell();

    expect(screen.getByRole('heading', { name: 'Tu cuenta no tiene acceso al panel' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByText('Contenido')).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Ver la tienda' })[0]).toHaveAttribute('href', '/');

    await user.click(screen.getByRole('button', { name: 'Salir y entrar con otra cuenta' }));
    expect(signOut).toHaveBeenCalled();
  });
});
