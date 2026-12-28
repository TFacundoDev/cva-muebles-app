import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminCategoriesView } from './admin-categories-view';

const mockUseApiData = vi.fn();
const push = vi.fn();
const del = vi.fn();

vi.mock('@/shared/auth/auth-context', () => ({
  useAuth: () => ({ api: { post: vi.fn(), patch: vi.fn(), del } }),
  useApiData: (path: string | null) => mockUseApiData(path),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const categories = [
  { id: 'c1', name: 'Living', slug: 'living', sortOrder: 0 },
  { id: 'c2', name: 'Comedor', slug: 'comedor', sortOrder: 1 },
];
const products = {
  items: [{ id: 'p1', category: categories[0], coverUrl: null }],
  total: 1,
  page: 1,
  pageSize: 100,
};

describe('AdminCategoriesView', () => {
  beforeEach(() => {
    push.mockReset();
    del.mockReset().mockResolvedValue(undefined);
    mockUseApiData.mockImplementation((path: string) => ({
      data: path === '/categories' ? categories : products,
      error: null,
      loading: false,
      reload: vi.fn(),
    }));
  });

  it('sends the owner to the furniture instead of deleting a category that has some', async () => {
    const user = userEvent.setup();
    render(<AdminCategoriesView />);

    await user.click(screen.getByRole('button', { name: 'Borrar Living' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByText('Tiene 1 mueble. Pasalo a otra categoría antes de borrarla.')).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Ver muebles' }));

    expect(push).toHaveBeenCalledWith('/admin/productos?categoria=living');
    expect(del).not.toHaveBeenCalled();
  });

  it('deletes an empty category after confirmation', async () => {
    const user = userEvent.setup();
    render(<AdminCategoriesView />);

    await user.click(screen.getByRole('button', { name: 'Borrar Comedor' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Borrar' }));

    expect(del).toHaveBeenCalledWith('/admin/categories/c2');
  });

  it('cancels a rename with Escape and returns focus to the rename button', async () => {
    const user = userEvent.setup();
    render(<AdminCategoriesView />);

    await user.click(screen.getByRole('button', { name: 'Renombrar Living' }));
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('textbox', { name: 'Nombre de la categoría' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Renombrar Living' })).toHaveFocus();
  });
});
