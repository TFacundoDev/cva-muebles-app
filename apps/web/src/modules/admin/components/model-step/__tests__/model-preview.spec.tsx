import type { ModelAdminDto } from '@cva/shared';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadModelViewer } from '@/shared/lib/model-viewer';
import { createMockApi } from '@/test/mocks';
import { ModelPreview } from '../model-preview';

const api = createMockApi();

vi.mock('@/shared/auth/auth-context', () => ({ useAuth: () => ({ api }) }));
vi.mock('@/shared/lib/model-viewer', () => ({ loadModelViewer: vi.fn() }));
vi.mock('@/shared/ui/model-parts', () => ({ ModelParts: () => null }));

const saved = { status: 'ready', posterUrl: 'https://cdn/poster.png' } as ModelAdminDto;
const toBlob = vi.fn();

async function setup(hasPoster: boolean) {
  const onPoster = vi.fn();
  const view = render(
    <ModelPreview
      productId="prod-1"
      name="Mesa"
      glbUrl="https://cdn/m.glb"
      hasPoster={hasPoster}
      onPoster={onPoster}
    />,
  );
  await act(async () => {});
  const viewer = screen.getByAltText('Modelo 3D de Mesa');
  Object.assign(viewer, { toBlob });
  return { ...view, onPoster, viewer };
}

const loadAndWait = async (viewer: HTMLElement) => {
  act(() => {
    viewer.dispatchEvent(new Event('load'));
  });
  await act(() => vi.advanceTimersByTimeAsync(600));
};

const coverButton = () => screen.getByRole('button', { name: 'Usar esta vista como portada del modelo' });

describe('ModelPreview', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(loadModelViewer).mockResolvedValue(undefined);
    toBlob.mockReset().mockResolvedValue(new Blob(['png'], { type: 'image/png' }));
    vi.mocked(api.upload).mockReset().mockResolvedValue('posters/m.png');
    vi.mocked(api.put).mockReset().mockResolvedValue(saved);
    vi.mocked(api.post).mockReset().mockResolvedValue(saved);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('avisa que el visor está cargando hasta que la librería está lista', () => {
    vi.mocked(loadModelViewer).mockReturnValue(new Promise(() => {}));

    render(<ModelPreview productId="p" name="Mesa" glbUrl="/m.glb" hasPoster onPoster={vi.fn()} />);

    expect(screen.getByText('Cargando el visor…')).toBeInTheDocument();
  });

  it('captura sola la portada una única vez cuando el modelo no tiene una', async () => {
    const { viewer, onPoster } = await setup(false);

    await loadAndWait(viewer);
    await loadAndWait(viewer);

    expect(toBlob).toHaveBeenCalledTimes(1);
    expect(api.upload).toHaveBeenCalledWith(
      '/admin/products/prod-1/model/upload-url',
      expect.any(File),
      { kind: 'image' },
      undefined,
    );
    expect(onPoster).toHaveBeenCalledWith(saved);
    expect(screen.getByText('Portada guardada.')).toBeInTheDocument();
  });

  it('no reemplaza sola una portada que ya existe', async () => {
    const { viewer } = await setup(true);

    await loadAndWait(viewer);

    expect(toBlob).not.toHaveBeenCalled();
  });

  it('guarda la vista actual cuando la persona lo pide, bloqueando el botón mientras tanto', async () => {
    const { onPoster } = await setup(true);
    let finish: (blob: Blob) => void = () => {};
    toBlob.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );

    fireEvent.click(coverButton());
    expect(screen.getByRole('button', { name: 'Guardando la portada…' })).toBeDisabled();

    await act(async () => finish(new Blob(['png'])));
    expect(onPoster).toHaveBeenCalledWith(saved);
    expect(coverButton()).toBeEnabled();
  });

  it('avisa cuando la portada no se puede guardar', async () => {
    vi.mocked(api.upload).mockRejectedValue(new Error('offline'));
    const { onPoster } = await setup(true);

    await act(async () => {
      fireEvent.click(coverButton());
    });

    expect(screen.getByText('No se pudo guardar la portada. Probá de nuevo.')).toBeInTheDocument();
    expect(onPoster).not.toHaveBeenCalled();
  });

  it('no captura nada si se cierra antes de que pase la espera', async () => {
    const { viewer, unmount } = await setup(false);
    act(() => {
      viewer.dispatchEvent(new Event('load'));
    });

    unmount();
    await act(() => vi.advanceTimersByTimeAsync(600));

    expect(toBlob).not.toHaveBeenCalled();
    expect(api.upload).not.toHaveBeenCalled();
  });
});
