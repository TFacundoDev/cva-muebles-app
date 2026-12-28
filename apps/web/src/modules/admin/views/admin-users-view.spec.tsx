import type { UserAdminDto } from '@cva/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminUsersView } from './admin-users-view';

const mockUseApiData = vi.fn();
const push = vi.fn();
const post = vi.fn();

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/shared/auth/auth-context', () => ({
  useAuth: () => ({ api: { post } }),
  useApiData: (path: string | null) => mockUseApiData(path),
}));

const users: UserAdminDto[] = [
  {
    id: 'u1',
    email: 'lucia@example.com',
    displayName: 'Lucía',
    avatarUrl: null,
    role: 'customer',
    createdAt: '2026-03-15T12:00:00.000Z',
    galleryPosts: 3,
    pending: false,
  },
  {
    id: 'u2',
    email: 'taller@example.com',
    displayName: '  ',
    avatarUrl: null,
    role: 'owner',
    createdAt: '2025-03-15T12:00:00.000Z',
    galleryPosts: 0,
    pending: false,
  },
];

function setup(data: UserAdminDto[]) {
  mockUseApiData.mockReturnValue({ data, error: null, loading: false });
  render(<AdminUsersView />);
  return userEvent.setup();
}

const rows = () => within(screen.getByRole('list', { name: 'Usuarios' })).getAllByRole('listitem');

describe('AdminUsersView', () => {
  beforeEach(() => vi.resetAllMocks());

  it('lists accounts with date, owner badge, photo count and a fallback name, linking to each one', () => {
    setup(users);

    expect(rows()[0]).toHaveTextContent('Lucía');
    expect(rows()[0]).toHaveTextContent('3 fotos');
    expect(rows()[0]).toHaveTextContent('Registrado el 15 de marzo de 2026');
    expect(screen.getByRole('link', { name: 'Lucía' })).toHaveAttribute('href', '/admin/usuarios/u1');
    expect(rows()[1]).toHaveTextContent('Sin nombre');
    expect(rows()[1]).toHaveTextContent('Dueño');
    expect(rows()[1]).not.toHaveTextContent('foto');
  });

  it('narrows the list with the filter blocks and marks the active one', async () => {
    const user = setup(users);
    const withPhotos = screen.getByRole('button', { name: /^Con fotos/ });
    expect(screen.getByRole('button', { name: /^Todos/ })).toHaveAttribute('aria-pressed', 'true');

    await user.click(withPhotos);

    expect(withPhotos).toHaveAttribute('aria-pressed', 'true');
    expect(withPhotos).toHaveTextContent('1');
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toHaveTextContent('Lucía');
  });

  it('offers to clear a search without matches', async () => {
    const user = setup(users);

    await user.type(screen.getByRole('searchbox', { name: 'Buscar por nombre o email' }), 'zzz');
    expect(screen.getByText('No hay coincidencias.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Limpiar búsqueda' }));

    expect(rows()).toHaveLength(2);
  });

  it('creates a user and opens their page', async () => {
    post.mockResolvedValue({ id: 'nuevo' });
    const user = setup(users);

    await user.click(screen.getByRole('button', { name: 'Nuevo usuario' }));
    await user.type(screen.getByLabelText('Nombre'), 'Marta');
    await user.type(screen.getByLabelText('Email'), ' Marta@Example.com ');
    await user.click(screen.getByRole('button', { name: 'Crear usuario' }));

    await waitFor(() => expect(push).toHaveBeenCalledWith('/admin/usuarios/nuevo'));
    expect(post).toHaveBeenCalledWith('/admin/users', { displayName: 'Marta', email: 'marta@example.com' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('points out what is missing, and keeps the form open when the API rejects it', async () => {
    post.mockRejectedValue(new Error('repetido'));
    const user = setup(users);

    await user.click(screen.getByRole('button', { name: 'Nuevo usuario' }));
    await user.type(screen.getByLabelText('Nombre'), 'Marta');
    await user.click(screen.getByRole('button', { name: 'Crear usuario' }));
    expect(screen.getByLabelText('Email')).toHaveFocus();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(post).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Email'), 'lucia@example.com');
    await user.click(screen.getByRole('button', { name: 'Crear usuario' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre')).toHaveValue('Marta');
    expect(push).not.toHaveBeenCalled();
  });

  it('says when nobody has signed in yet', () => {
    setup([]);

    expect(screen.getByText('Todavía no entró nadie.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Limpiar búsqueda' })).not.toBeInTheDocument();
  });
});
