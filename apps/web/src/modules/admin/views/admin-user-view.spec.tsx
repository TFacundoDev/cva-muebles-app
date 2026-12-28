import type { UserDetailDto } from '@cva/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminUserView } from './admin-user-view';

const push = vi.fn();
const replace = vi.fn();
const mockUseApiData = vi.fn();
const api = { patch: vi.fn(), del: vi.fn() };

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'u1' }),
  useRouter: () => ({ push, replace }),
}));
vi.mock('@/shared/auth/auth-context', () => ({
  useAuth: () => ({ api }),
  useApiData: (path: string | null) => mockUseApiData(path),
}));

const lucia: UserDetailDto = {
  id: 'u1',
  email: 'lucia@example.com',
  displayName: 'Lucía',
  avatarUrl: null,
  role: 'customer',
  createdAt: '2026-03-15T12:00:00.000Z',
  galleryPosts: 1,
  pending: false,
  photos: [
    {
      id: 'g1',
      imageUrl: '/foto.jpg',
      caption: 'En el comedor',
      authorName: 'Lucía',
      authorAvatarUrl: null,
      status: 'pending',
      createdAt: '2026-04-02T12:00:00.000Z',
      product: null,
    },
  ],
  favorites: [
    {
      id: 'p1',
      slug: 'mesa-roble',
      name: 'Mesa Roble',
      category: { id: 'c1', name: 'Mesas', slug: 'mesas' },
      price: 1000,
      coverUrl: null,
      has3d: false,
      woods: [],
      featured: false,
      status: 'published',
    },
  ],
};
const pending: UserDetailDto = { ...lucia, pending: true, galleryPosts: 0, photos: [], favorites: [] };

function setup(data: UserDetailDto) {
  const setData = vi.fn();
  mockUseApiData.mockReturnValue({ data, error: null, loading: false, setData });
  render(<AdminUserView />);
  return { user: userEvent.setup(), setData };
}

describe('AdminUserView', () => {
  beforeEach(() => vi.resetAllMocks());

  it('shows who the user is, the sign-up date, their photos and their favorites', () => {
    setup(lucia);

    expect(mockUseApiData).toHaveBeenCalledWith('/admin/users/u1');
    expect(screen.getByRole('heading', { level: 1, name: 'Lucía' })).toBeInTheDocument();
    expect(screen.getByText('lucia@example.com')).toBeInTheDocument();
    expect(screen.getByText('Registrado el 15 de marzo de 2026')).toBeInTheDocument();
    const photo = within(screen.getByRole('list', { name: 'Fotos' })).getByRole('listitem');
    expect(photo).toHaveTextContent('Pendiente');
    expect(photo).toHaveTextContent('Mueble no publicado');
    expect(screen.getByRole('link', { name: /Mesa Roble/ })).toHaveAttribute('href', '/admin/productos/p1');
  });

  it('edits the name and leaves the Google email alone', async () => {
    const updated = { ...lucia, displayName: 'Lucía Fernández' };
    api.patch.mockResolvedValue(updated);
    const { user, setData } = setup(lucia);

    await user.click(screen.getByRole('button', { name: 'Editar' }));
    const dialog = screen.getByRole('dialog', { name: 'Editar usuario' });
    const name = within(dialog).getByLabelText('Nombre');
    expect(name).toHaveFocus();
    expect(within(dialog).getByLabelText('Email')).toHaveAttribute('readonly');
    await user.clear(name);
    await user.type(name, 'Lucía Fernández{Enter}');

    await waitFor(() => expect(setData).toHaveBeenCalledWith(updated));
    expect(api.patch).toHaveBeenCalledWith('/admin/users/u1', { displayName: 'Lucía Fernández' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it('follows a user whose email changed before they signed in', async () => {
    api.patch.mockResolvedValue({ ...pending, id: 'u2', email: 'lu@example.com' });
    const { user } = setup(pending);
    expect(screen.getByText('Sin entrar')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Editar' }));
    const email = screen.getByLabelText('Email');
    await user.clear(email);
    await user.type(email, 'lu@example.com{Enter}');

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/admin/usuarios/u2'));
    expect(api.patch).toHaveBeenCalledWith('/admin/users/u1', { displayName: 'Lucía', email: 'lu@example.com' });
  });

  it('deletes only after confirming, then goes back to the list', async () => {
    api.del.mockResolvedValue(undefined);
    const { user } = setup(lucia);

    await user.click(screen.getByRole('button', { name: 'Borrar' }));
    const dialog = screen.getByRole('dialog', { name: 'Borrar a Lucía' });
    expect(dialog).toHaveTextContent('No se puede deshacer');
    expect(api.del).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Borrar' }));

    await waitFor(() => expect(push).toHaveBeenCalledWith('/admin/usuarios'));
    expect(api.del).toHaveBeenCalledWith('/admin/users/u1');
  });

  it('stays on the page and says why when deleting fails', async () => {
    api.del.mockRejectedValue(new Error('caída'));
    const { user } = setup(lucia);

    await user.click(screen.getByRole('button', { name: 'Borrar' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Borrar' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it('never offers to delete an owner', () => {
    setup({ ...lucia, role: 'owner' });

    expect(screen.getByRole('button', { name: 'Editar' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Borrar' })).not.toBeInTheDocument();
  });
});
