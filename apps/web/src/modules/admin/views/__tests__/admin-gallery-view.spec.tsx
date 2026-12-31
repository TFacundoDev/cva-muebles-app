import type { GalleryAdminDto } from '@cva/shared';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminGalleryView } from '../admin-gallery-view';

const mockUseApiData = vi.fn();
const patch = vi.fn();
let items: GalleryAdminDto[] = [];

vi.mock('@/shared/auth/auth-context', () => ({
  useAuth: () => ({ api: { patch, del: vi.fn() } }),
  useApiData: (path: string | null) => mockUseApiData(path),
}));

const post = (id: string, product: string): GalleryAdminDto => ({
  id,
  imageUrl: `https://cdn.example.com/${id}.jpg`,
  authorName: `Author ${id}`,
  authorAvatarUrl: null,
  authorEmail: `${id}@example.com`,
  caption: '',
  status: 'pending',
  createdAt: '2026-12-01T12:00:00.000Z',
  moderatedAt: null,
  product: { id, name: product, slug: id, categorySlug: 'living' },
});

const dialog = () => within(screen.getByRole('dialog'));
const shownTitle = () => dialog().getByRole('heading', { level: 2 });

describe('AdminGalleryView large view', () => {
  beforeEach(() => {
    items = [post('a', 'Mesa'), post('b', 'Silla')];
    patch.mockReset().mockImplementation(async (path: string) => {
      items = items.filter((item) => !path.endsWith(`/${item.id}`));
    });
    mockUseApiData.mockImplementation((path: string) => ({
      data: path.endsWith('/counts')
        ? { pending: items.length, approved: 0, rejected: 0, hidden: 0 }
        : { items, total: items.length, page: 1, pageSize: 60 },
      error: null,
      loading: false,
      reload: vi.fn(),
    }));
  });

  it('browses with the arrow keys and returns focus on Escape', async () => {
    const user = userEvent.setup();
    render(<AdminGalleryView />);
    const opener = screen.getByRole('button', { name: 'Ampliar la foto de Author a' });

    await user.click(opener);
    await user.keyboard('{ArrowRight}');
    expect(shownTitle()).toHaveTextContent('Silla');
    await user.keyboard('{ArrowLeft}');
    expect(shownTitle()).toHaveTextContent('Mesa');
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('advances to the next photo after moderating and closes after the last one', async () => {
    const user = userEvent.setup();
    render(<AdminGalleryView />);

    await user.click(screen.getByRole('button', { name: 'Ampliar la foto de Author a' }));
    await user.click(dialog().getByRole('button', { name: 'Aprobar' }));
    expect(shownTitle()).toHaveTextContent('Silla');
    await user.click(dialog().getByRole('button', { name: 'Rechazar' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(patch).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('heading', { level: 1, name: 'Galería' })).toHaveFocus();
  });
});
