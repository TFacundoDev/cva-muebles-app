import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminCategoriesView } from '../admin-categories-view';

const mockUseApiData = vi.fn();
const push = vi.fn();
const del = vi.fn();
const patch = vi.fn();

vi.mock('@/shared/auth/auth-context', () => ({
  useAuth: () => ({ api: { post: vi.fn(), patch, del } }),
  useApiData: (path: string | null) => mockUseApiData(path),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const category = (id: string, name: string, sortOrder: number) => ({ id, name, slug: id, sortOrder });
let categories: ReturnType<typeof category>[] = [];
const two = [
  { id: 'c1', name: 'Living', slug: 'living', sortOrder: 0 },
  { id: 'c2', name: 'Comedor', slug: 'comedor', sortOrder: 1 },
];
const products = {
  items: [{ id: 'p1', category: two[0], coverUrl: null }],
  total: 1,
  page: 1,
  pageSize: 100,
};

describe('AdminCategoriesView', () => {
  beforeEach(() => {
    push.mockReset();
    categories = two;
    patch.mockReset().mockResolvedValue(undefined);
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

  it('shows the first three as home cards and moves another one there in one step', async () => {
    const user = userEvent.setup();
    categories = ['A', 'B', 'C', 'D', 'E'].map((name, index) => category(name.toLowerCase(), name, index));
    render(<AdminCategoriesView />);
    const [home, catalog] = screen.getAllByRole('list');
    const names = (list: HTMLElement) =>
      within(list)
        .getAllByRole('heading')
        .map((heading) => heading.textContent);

    expect(names(home)).toEqual(['A', 'B', 'C']);
    expect(names(catalog)).toEqual(['D', 'E']);
    expect(screen.getByRole('figure', { name: 'Así queda el menú del catálogo' })).toHaveTextContent('TodosABCDE');

    await user.click(screen.getByRole('button', { name: 'Poner E en la portada' }));

    expect(patch.mock.calls).toEqual([
      ['/admin/categories/e', { sortOrder: 2 }],
      ['/admin/categories/c', { sortOrder: 3 }],
      ['/admin/categories/d', { sortOrder: 4 }],
    ]);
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
