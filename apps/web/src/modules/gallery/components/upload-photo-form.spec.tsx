import type { GalleryMineDto, Paginated, ProductSummaryDto } from '@cva/shared';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { UploadPhotoForm } from './upload-photo-form';

const mockUseAuth = vi.fn();
const mockUseApiData = vi.fn();

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/shared/auth/auth-context', () => ({
  useAuth: () => mockUseAuth(),
  useApiData: (path: string | null) => mockUseApiData(path),
}));

const sampleProducts: Paginated<ProductSummaryDto> = {
  items: [
    {
      id: 'prod-1',
      name: 'Mesa Algarrobo',
      slug: 'mesa-algarrobo',
      category: { id: 'cat-1', name: 'Mesas', slug: 'mesas' },
      price: 250000,
      coverUrl: 'https://cdn.example.com/mesa.webp',
      has3d: true,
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
  ],
  total: 2,
  page: 1,
  pageSize: 60,
};

function makeAuth(overrides: Record<string, unknown> = {}) {
  return {
    status: 'guest',
    me: null,
    error: null,
    mode: 'dev',
    api: {
      upload: vi.fn().mockResolvedValue('gallery/photo-1.webp'),
      post: vi.fn().mockResolvedValue({}),
    },
    signInWithGoogle: vi.fn().mockResolvedValue(undefined),
    signInDev: vi.fn().mockResolvedValue(undefined),
    signOut: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function mockApiDataByPath(
  products: Paginated<ProductSummaryDto> | null = sampleProducts,
  mine: GalleryMineDto[] | null = [],
  reloadMine = vi.fn().mockResolvedValue(undefined),
) {
  mockUseApiData.mockImplementation((path: string | null) => {
    if (path === '/products?pageSize=60') {
      return { data: products, error: null, loading: false, reload: vi.fn(), setData: vi.fn() };
    }
    if (path === '/gallery/mine') {
      return { data: mine, error: null, loading: false, reload: reloadMine, setData: vi.fn() };
    }
    return { data: null, error: null, loading: false, reload: vi.fn(), setData: vi.fn() };
  });
}

describe('UploadPhotoForm', () => {
  beforeEach(() => {
    mockUseAuth.mockReset();
    mockUseApiData.mockReset();
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-preview');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders LoginPanel and not the upload form when user is not authenticated', () => {
    mockUseAuth.mockReturnValue(makeAuth({ status: 'guest', me: null, mode: 'dev' }));
    mockApiDataByPath(null, null);

    render(<UploadPhotoForm />);

    expect(screen.getByText(/Para subir una foto necesitás entrar con tu cuenta/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument();
    expect(screen.queryByLabelText('¿Qué mueble es?')).not.toBeInTheDocument();
  });

  it('renders loading spinner while auth status is loading', () => {
    mockUseAuth.mockReturnValue(makeAuth({ status: 'loading', me: null }));
    mockApiDataByPath(null, null);

    render(<UploadPhotoForm />);

    expect(screen.getByRole('status')).toHaveTextContent('Cargando…');
  });

  it('shows an error when an unsupported file format is selected', async () => {
    const user = userEvent.setup({ applyAccept: false });
    mockUseAuth.mockReturnValue(
      makeAuth({
        status: 'user',
        me: { id: 'u-1', email: 'clienta@cva.test', displayName: 'Lucía', role: 'user' },
      }),
    );
    mockApiDataByPath(sampleProducts, []);

    render(<UploadPhotoForm />);

    const fileInput = screen.getByLabelText('Elegir foto');
    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    await user.upload(fileInput, badFile);

    expect(await screen.findByRole('alert')).toHaveTextContent('Elegí una foto en formato JPG, PNG o WebP.');
  });

  it('renders product selector and submits the upload flow', async () => {
    const user = userEvent.setup();
    const upload = vi.fn().mockResolvedValue('gallery/uploaded.jpg');
    const post = vi.fn().mockResolvedValue({ id: 'g-1' });
    const reloadMine = vi.fn().mockResolvedValue(undefined);

    mockUseAuth.mockReturnValue(
      makeAuth({
        status: 'user',
        me: { id: 'u-1', email: 'clienta@cva.test', displayName: 'Lucía', role: 'user' },
        api: { upload, post },
      }),
    );
    mockApiDataByPath(sampleProducts, [], reloadMine);

    render(<UploadPhotoForm />);

    expect(screen.getByText(/Entraste como Lucía\./)).toBeInTheDocument();

    const select = screen.getByLabelText('¿Qué mueble es?');
    expect(screen.getByRole('option', { name: 'Mesa Algarrobo' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Silla Lapacho' })).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: 'Enviar para aprobación' });
    expect(submitBtn).toBeDisabled();

    // Complete valid flow
    await user.selectOptions(select, 'prod-1');
    const fileInput = screen.getByLabelText('Elegir foto');
    const validFile = new File(['img-bytes'], 'living.jpg', { type: 'image/jpeg' });
    await user.upload(fileInput, validFile);
    await user.type(screen.getByLabelText(/Comentario/), 'Quedó hermoso');
    await user.click(screen.getByRole('checkbox'));

    expect(submitBtn).toBeEnabled();
    await user.click(submitBtn);

    await waitFor(() => {
      expect(upload).toHaveBeenCalledWith('/gallery/upload-url', validFile, {}, expect.any(Function));
      expect(post).toHaveBeenCalledWith('/gallery', {
        key: 'gallery/uploaded.jpg',
        productId: 'prod-1',
        caption: 'Quedó hermoso',
        consent: true,
      });
      expect(reloadMine).toHaveBeenCalledTimes(1);
    });

    expect(await screen.findByRole('status')).toHaveTextContent('¡Gracias! Recibimos tu foto.');
  });
});
