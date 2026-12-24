import type { GalleryMineDto, MeDto, ProductSummaryDto } from '@cva/shared';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Api } from '@/shared/api/browser-client';
import { AccountView } from './account-view';

const mockPush = vi.fn();
const mockReplace = vi.fn();
const mockUseAuth = vi.fn();
const mockUseFavorites = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
  usePathname: () => '/mi-cuenta',
}));

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/image', () => ({
  default: ({ alt, src }: { alt: string; src: string }) => <img alt={alt} src={src} />,
}));

vi.mock('@/shared/auth/auth-context', () => ({
  useAuth: () => mockUseAuth(),
  useOptionalAuth: () => mockUseAuth(),
}));

vi.mock('@/shared/favorites/favorites-context', () => ({
  useFavorites: () => mockUseFavorites(),
  useOptionalFavorites: () => mockUseFavorites(),
}));

const sampleProducts: ProductSummaryDto[] = [
  {
    id: 'prod-1',
    name: 'Mesa Algarrobo',
    slug: 'mesa-algarrobo',
    category: { id: 'cat-1', name: 'Mesas', slug: 'mesas' },
    price: 250000,
    coverUrl: 'https://cdn.example.com/mesa.webp',
    has3d: false,
    woods: ['Algarrobo'],
    featured: true,
    status: 'published',
  },
  {
    id: 'prod-2',
    name: 'Silla Lapacho',
    slug: 'silla-lapacho',
    category: { id: 'cat-2', name: 'Sillas', slug: 'sillas' },
    price: 90000,
    coverUrl: null,
    has3d: false,
    woods: ['Lapacho'],
    featured: false,
    status: 'published',
  },
];

const sampleGallery: GalleryMineDto[] = [
  {
    id: 'g-1',
    imageUrl: 'https://cdn.example.com/g1.webp',
    caption: 'En el living de casa',
    authorName: 'Ana Pérez',
    authorAvatarUrl: null,
    product: { id: 'prod-1', name: 'Mesa Algarrobo', slug: 'mesa-algarrobo', categorySlug: 'mesas' },
    createdAt: '2026-01-10T10:00:00.000Z',
    status: 'pending',
  },
  {
    id: 'g-2',
    imageUrl: 'https://cdn.example.com/g2.webp',
    caption: 'Quedó hermosa en el comedor',
    authorName: 'Ana Pérez',
    authorAvatarUrl: null,
    product: { id: 'prod-2', name: 'Silla Lapacho', slug: 'silla-lapacho', categorySlug: 'sillas' },
    createdAt: '2026-01-11T10:00:00.000Z',
    status: 'approved',
  },
  {
    id: 'g-3',
    imageUrl: 'https://cdn.example.com/g3.webp',
    caption: 'Foto un poco oscura',
    authorName: 'Ana Pérez',
    authorAvatarUrl: null,
    product: null,
    createdAt: '2026-01-12T10:00:00.000Z',
    status: 'rejected',
  },
  {
    id: 'g-4',
    imageUrl: 'https://cdn.example.com/g4.webp',
    caption: 'Ocultada por moderación',
    authorName: 'Ana Pérez',
    authorAvatarUrl: null,
    product: null,
    createdAt: '2026-01-13T10:00:00.000Z',
    status: 'hidden',
  },
];

function createMockApi(): Api {
  return {
    get: vi.fn().mockResolvedValue(sampleGallery),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    del: vi.fn(),
    upload: vi.fn(),
  };
}

function makeAuth(me: MeDto, api: Api) {
  return {
    status: 'user' as const,
    me,
    error: null,
    mode: 'dev' as const,
    api,
    refreshMe: vi.fn().mockResolvedValue(undefined),
    signInWithGoogle: vi.fn(),
    signInDev: vi.fn(),
    signOut: vi.fn().mockResolvedValue(undefined),
  };
}

describe('AccountView', () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockReplace.mockReset();
    mockUseAuth.mockReset();
    mockUseFavorites.mockReset();
    mockUseFavorites.mockReturnValue({
      ids: new Set(sampleProducts.map((p) => p.id)),
      items: sampleProducts,
      count: sampleProducts.length,
      loading: false,
      isFavorite: (id: string) => sampleProducts.some((p) => p.id === id),
      toggle: vi.fn(),
      reload: vi.fn(),
    });
  });

  it('renders favorites tab with WhatsApp inquiry link containing saved furniture names', async () => {
    const api = createMockApi();
    const customer: MeDto = {
      id: 'u-1',
      email: 'ana@example.com',
      displayName: 'Ana Pérez',
      avatarUrl: null,
      role: 'customer',
    };
    mockUseAuth.mockReturnValue(makeAuth(customer, api));

    render(<AccountView whatsappNumber="5493794123456" />);

    const waLink = await screen.findByRole('link', { name: /consultar mis favoritos por whatsapp/i });
    const href = waLink.getAttribute('href') ?? '';
    expect(href).toContain('https://wa.me/5493794123456?text=');
    expect(decodeURIComponent(href)).toContain('Mesa Algarrobo');
    expect(decodeURIComponent(href)).toContain('Silla Lapacho');
    expect(screen.queryByRole('link', { name: /ir al panel/i })).not.toBeInTheDocument();
  });

  it('shows "Ir al panel" link only for owner accounts', async () => {
    const api = createMockApi();
    const owner: MeDto = {
      id: 'u-owner',
      email: 'dueno@example.com',
      displayName: 'Carlos Dueño',
      avatarUrl: null,
      role: 'owner',
    };
    mockUseAuth.mockReturnValue(makeAuth(owner, api));

    render(<AccountView whatsappNumber="5493794123456" />);

    const panelLink = await screen.findByRole('link', { name: /ir al panel/i });
    expect(panelLink).toHaveAttribute('href', '/admin');
  });

  it('lets the user update their display name in the profile tab', async () => {
    const user = userEvent.setup();
    const api = createMockApi();
    const customer: MeDto = {
      id: 'u-1',
      email: 'ana@example.com',
      displayName: 'Ana Pérez',
      avatarUrl: null,
      role: 'customer',
    };
    const auth = makeAuth(customer, api);
    vi.mocked(api.patch).mockResolvedValue({ ...customer, displayName: 'Ana Gómez' });
    mockUseAuth.mockReturnValue(auth);

    render(<AccountView whatsappNumber="" />);

    await user.click(screen.getByRole('tab', { name: /mi perfil/i }));
    const input = screen.getByLabelText(/nombre visible/i);
    await user.clear(input);
    await user.type(input, 'Ana Gómez');
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/me', { displayName: 'Ana Gómez' });
      expect(auth.refreshMe).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText(/nombre actualizado correctamente/i)).toBeInTheDocument();
  });

  it('renders all gallery status badges including Oculta in my-gallery tab', async () => {
    const user = userEvent.setup();
    const api = createMockApi();
    const customer: MeDto = {
      id: 'u-1',
      email: 'ana@example.com',
      displayName: 'Ana Pérez',
      avatarUrl: null,
      role: 'customer',
    };
    mockUseAuth.mockReturnValue(makeAuth(customer, api));

    render(<AccountView whatsappNumber="" />);

    await user.click(await screen.findByRole('tab', { name: /mis fotos \(4\)/i }));

    expect(screen.getByText('En revisión')).toBeInTheDocument();
    expect(screen.getByText('Publicada')).toBeInTheDocument();
    expect(screen.getByText('No aprobada')).toBeInTheDocument();
    expect(screen.getByText('Oculta')).toBeInTheDocument();
  });

  const someone: MeDto = {
    id: 'u-1',
    email: 'ana@example.com',
    displayName: 'Ana Pérez',
    avatarUrl: null,
    role: 'customer',
  };

  async function openGallery(api: Api) {
    mockUseAuth.mockReturnValue(makeAuth(someone, api));
    const user = userEvent.setup();
    render(<AccountView whatsappNumber="" />);
    await user.click(await screen.findByRole('tab', { name: /mis fotos \(4\)/i }));
    return user;
  }

  it('deletes an own photo only after confirming in the page', async () => {
    const api = createMockApi();
    const nativeConfirm = vi.spyOn(window, 'confirm');
    const user = await openGallery(api);

    await user.click(screen.getAllByRole('button', { name: 'Eliminar' })[1]);
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(api.del).not.toHaveBeenCalled();

    await user.click(screen.getAllByRole('button', { name: 'Eliminar' })[1]);
    await user.click(screen.getByRole('button', { name: 'Eliminar foto' }));

    expect(api.del).toHaveBeenCalledWith('/gallery/mine/g-2');
    await waitFor(() => expect(screen.queryByText('Quedó hermosa en el comedor')).not.toBeInTheDocument());
    expect(screen.getByRole('tab', { name: /mis fotos \(3\)/i })).toBeInTheDocument();
    expect(nativeConfirm).not.toHaveBeenCalled();
    nativeConfirm.mockRestore();
  });

  it('keeps the photo and shows the error when deleting fails', async () => {
    const api = createMockApi();
    vi.mocked(api.del).mockRejectedValue(new Error('No se pudo borrar'));
    const user = await openGallery(api);

    await user.click(screen.getAllByRole('button', { name: 'Eliminar' })[0]);
    await user.click(screen.getByRole('button', { name: 'Eliminar foto' }));

    expect(await screen.findByText('No se pudo borrar')).toBeInTheDocument();
    expect(screen.getByText('En el living de casa')).toBeInTheDocument();
  });

  async function startAccountDeletion(auth: ReturnType<typeof makeAuth>) {
    mockUseAuth.mockReturnValue(auth);
    const user = userEvent.setup();
    const view = render(<AccountView whatsappNumber="" />);
    await user.click(screen.getByRole('tab', { name: /mi perfil/i }));
    await user.click(screen.getByRole('button', { name: 'Eliminar mi cuenta' }));
    return { user, view };
  }

  it('requires typing ELIMINAR before deleting the account, then signs out and goes home', async () => {
    const api = createMockApi();
    const auth = makeAuth(someone, api);
    const { user } = await startAccountDeletion(auth);
    const submit = screen.getByRole('button', { name: 'Eliminar definitivamente' });

    expect(submit).toBeDisabled();
    await user.type(screen.getByLabelText(/escribí eliminar/i), 'ELIMINA');
    expect(submit).toBeDisabled();
    expect(api.del).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/escribí eliminar/i), 'R');
    await user.click(submit);

    expect(api.del).toHaveBeenCalledWith('/me');
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/'));
    expect(auth.signOut).toHaveBeenCalledTimes(1);
  });

  it('does not send the user to /ingresar when the session closes after deleting', async () => {
    const api = createMockApi();
    const auth = makeAuth(someone, api);
    const { user, view } = await startAccountDeletion(auth);
    auth.signOut.mockImplementation(async () => {
      mockUseAuth.mockReturnValue({ ...auth, status: 'guest', me: null });
      view.rerender(<AccountView whatsappNumber="" />);
    });

    await user.type(screen.getByLabelText(/escribí eliminar/i), 'ELIMINAR');
    await user.click(screen.getByRole('button', { name: 'Eliminar definitivamente' }));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/'));
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('stays signed in and shows the error when account deletion fails', async () => {
    const api = createMockApi();
    vi.mocked(api.del).mockRejectedValue(new Error('No se pudo eliminar la cuenta'));
    const auth = makeAuth(someone, api);
    const { user } = await startAccountDeletion(auth);

    await user.type(screen.getByLabelText(/escribí eliminar/i), 'eliminar');
    await user.click(screen.getByRole('button', { name: 'Eliminar definitivamente' }));

    expect(await screen.findByText('No se pudo eliminar la cuenta')).toBeInTheDocument();
    expect(auth.signOut).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  });
});
