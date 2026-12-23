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
});
