import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import { createMockApi } from '@/test/mocks';
import type { Api } from '@/shared/api/browser-client';
import { ProductEditor } from '../product-editor';

const api = createMockApi() as unknown as Record<keyof Api, Mock>;
const categories = { data: [{ id: 'c1', name: 'Living', slug: 'living', sortOrder: 0 }], loading: false };
let routeId = 'prod-1';

vi.mock('@/shared/auth/auth-context', () => ({
  useAuth: () => ({ api }),
  useApiData: () => categories,
}));

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: routeId }),
  useRouter: () => ({ replace: vi.fn() }),
}));

// Stands in for the step that refreshes the product when its model changes.
vi.mock('../model-step', () => ({
  ModelStep: ({ onChange }: { onChange(): Promise<void> }) => (
    <button type="button" onClick={() => void onChange()}>
      Refresh
    </button>
  ),
}));

const product = {
  id: 'prod-1',
  slug: 'mesa',
  name: 'Mesa',
  description: '',
  price: null,
  widthCm: null,
  depthCm: null,
  heightCm: null,
  woods: ['Algarrobo'],
  materials: '',
  featured: false,
  status: 'draft',
  category: { id: 'c1', name: 'Living', slug: 'living' },
  images: [],
  coverUrl: null,
  has3d: false,
  model: null,
  modelAdmin: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('ProductEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    routeId = 'prod-1';
    api.get.mockResolvedValue(product);
    window.location.hash = '';
  });

  it('keeps unsaved values across steps and warns before leaving only then', async () => {
    const user = userEvent.setup();
    render(<ProductEditor />);
    const name = await screen.findByRole('textbox', { name: 'Nombre' });
    const leave = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(leave()).toBe(false);

    await user.type(name, ' grande');
    await user.click(screen.getByRole('tab', { name: /Fotos/ }));
    await user.click(screen.getByRole('tab', { name: /Datos/ }));

    expect(screen.getByRole('textbox', { name: 'Nombre' })).toHaveValue('Mesa grande');
    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    expect(leave()).toBe(true);
  });

  it('saves pending changes before publishing them', async () => {
    api.patch.mockImplementation((_path: string, data: object) => Promise.resolve({ ...product, ...data }));
    const user = userEvent.setup();
    render(<ProductEditor />);
    await user.type(await screen.findByRole('textbox', { name: 'Nombre' }), ' grande');
    await user.click(screen.getByRole('tab', { name: /Publicar/ }));
    await user.click(screen.getByRole('button', { name: 'Guardar y publicar' }));

    expect(await screen.findByText('Se ve en la tienda.')).toBeInTheDocument();
    expect(api.patch.mock.calls.map(([, data]) => data)).toEqual([
      expect.objectContaining({ name: 'Mesa grande' }),
      { status: 'published' },
    ]);
  });

  it('keeps unsaved values when refreshing the product fails', async () => {
    const user = userEvent.setup();
    render(<ProductEditor />);
    await user.type(await screen.findByRole('textbox', { name: 'Nombre' }), ' grande');
    await user.click(screen.getByRole('tab', { name: /Modelo 3D/ }));
    api.get.mockRejectedValueOnce(new Error('offline'));
    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    await user.click(screen.getByRole('tab', { name: /Datos/ }));
    expect(screen.getByRole('textbox', { name: 'Nombre' })).toHaveValue('Mesa grande');
  });

  it('goes back to the details instead of publishing when they are invalid', async () => {
    const user = userEvent.setup();
    render(<ProductEditor />);
    await user.clear(await screen.findByRole('textbox', { name: 'Nombre' }));
    await user.click(screen.getByRole('tab', { name: /Publicar/ }));
    await user.click(screen.getByRole('button', { name: 'Guardar y publicar' }));

    expect(await screen.findByRole('textbox', { name: 'Nombre' })).toHaveAttribute('aria-invalid', 'true');
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('blocks the form from the moment a new product is being created', async () => {
    routeId = 'nuevo';
    let finish = (_product: object) => {};
    api.post.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const user = userEvent.setup();
    render(<ProductEditor />);
    const name = screen.getByRole('textbox', { name: 'Nombre' });
    await user.type(name, 'Mesa');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Categoría' }), 'c1');
    await user.click(screen.getByRole('button', { name: 'Guardar y seguir' }));
    expect(name).toBeDisabled();

    // The page of the new product is still opening.
    await act(async () => finish(product));
    expect(name).toBeDisabled();
  });

  it('shows errors next to their fields and focuses the first one', async () => {
    routeId = 'nuevo';
    const user = userEvent.setup();
    render(<ProductEditor />);
    await user.type(screen.getByRole('textbox', { name: /Precio/ }), 'abc');
    await user.click(screen.getByRole('button', { name: 'Guardar y seguir' }));

    const name = screen.getByRole('textbox', { name: 'Nombre' });
    expect(name).toHaveFocus();
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name).toHaveAccessibleDescription('Poné un nombre de hasta 120 letras');
    expect(screen.getByRole('alert')).toHaveTextContent('Revisá: Nombre, Categoría, Precio.');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('adds wood chips with Enter, comma, and blur, removes them, and saves the list', async () => {
    api.patch.mockResolvedValue(product);
    const user = userEvent.setup();
    render(<ProductEditor />);
    const woods = await screen.findByRole('textbox', { name: 'Maderas' });

    await user.type(woods, 'Lapacho{Enter}Cedro,algarrobo,Roble');
    await user.tab();
    await user.click(screen.getByRole('button', { name: 'Quitar Cedro' }));
    await user.click(screen.getByRole('button', { name: 'Guardar datos' }));

    expect(api.patch).toHaveBeenCalledWith(
      '/admin/products/prod-1',
      expect.objectContaining({ woods: ['Algarrobo', 'Lapacho', 'Roble'] }),
    );
  });

  it('explains why the product is not featured and turns the switch on', async () => {
    const user = userEvent.setup();
    render(<ProductEditor />);
    await user.click(await screen.findByRole('button', { name: 'Vista previa' }));
    const frame = screen.getByTitle<HTMLIFrameElement>('Vista previa del producto en la tienda');

    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: { type: 'cva-preview:status', scene: 'portada', reason: 'not-featured' },
          origin: window.location.origin,
          source: frame.contentWindow,
        }),
      );
    });

    expect(screen.getByText('Marcalo como destacado para que salga en la portada.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Destacar' }));
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('switch', { name: /Destacado/ })).toBeChecked();
  });
});
