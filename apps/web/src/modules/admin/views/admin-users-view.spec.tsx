import type { UserAdminDto } from '@cva/shared';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AdminUsersView } from './admin-users-view';

const mockUseApiData = vi.fn();

vi.mock('@/shared/auth/auth-context', () => ({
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
  },
  {
    id: 'u2',
    email: 'taller@example.com',
    displayName: '  ',
    avatarUrl: null,
    role: 'owner',
    createdAt: '2025-03-15T12:00:00.000Z',
    galleryPosts: 0,
  },
];

function setup(data: UserAdminDto[]) {
  mockUseApiData.mockReturnValue({ data, error: null, loading: false });
  render(<AdminUsersView />);
  return userEvent.setup();
}

const rows = () => within(screen.getByRole('list', { name: 'Usuarios' })).getAllByRole('listitem');

describe('AdminUsersView', () => {
  it('lists accounts with owner badge, photo count and a fallback name', () => {
    setup(users);

    expect(rows()[0]).toHaveTextContent('Lucía');
    expect(rows()[0]).toHaveTextContent('3 fotos');
    expect(rows()[0]).toHaveTextContent('Desde marzo de 2026');
    expect(rows()[1]).toHaveTextContent('Sin nombre');
    expect(rows()[1]).toHaveTextContent('Dueño');
    expect(rows()[1]).not.toHaveTextContent('foto');
  });

  it('offers to clear a search without matches', async () => {
    const user = setup(users);

    await user.type(screen.getByRole('searchbox', { name: 'Buscar por nombre o email' }), 'zzz');
    expect(screen.getByText('No hay coincidencias.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Limpiar búsqueda' }));

    expect(rows()).toHaveLength(2);
  });

  it('says when nobody has signed in yet', () => {
    setup([]);

    expect(screen.getByText('Todavía no entró nadie.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Limpiar búsqueda' })).not.toBeInTheDocument();
  });
});
