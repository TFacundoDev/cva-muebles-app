import type { ImageDto, ModelPublicDto } from '@cva/shared';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadModelViewer } from '@/shared/lib/model-viewer';
import { ArButton, ProductStage, ViewerProvider } from '../product-viewer';

vi.mock('@/shared/lib/model-viewer', () => ({ loadModelViewer: vi.fn() }));
vi.mock('@/shared/ui/model-parts', () => ({ ModelParts: () => null }));

const model: ModelPublicDto = { glbUrl: '/m.glb', posterUrl: '/poster.png', sizeBytes: 2_000_000 };
const images = [{ id: 'i1', url: '/foto-1.jpg' }] as ImageDto[];

function renderViewer(value: ModelPublicDto | null = model, photos: ImageDto[] = images) {
  return render(
    <ViewerProvider model={value}>
      <ProductStage name="Mesa" images={photos} />
      <ArButton />
    </ViewerProvider>,
  );
}

const arButton = () => screen.getByRole('button', { name: /Ver en mi casa|Abrir la cámara|Preparando/ });
const flush = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

function markLoaded(canActivateAR: boolean) {
  const element = screen.getByAltText('Modelo 3D de Mesa');
  const activateAR = vi.fn();
  Object.assign(element, { loaded: true, canActivateAR, activateAR });
  return activateAR;
}

async function prepare(canActivateAR: boolean) {
  fireEvent.click(arButton());
  await flush();
  const activateAR = markLoaded(canActivateAR);
  await flush(150);
  return activateAR;
}

describe('Visor del producto con modelo 3D', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(loadModelViewer).mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('muestra el visor 3D solo cuando se pide y permite volver a la foto', async () => {
    renderViewer();
    expect(screen.queryByAltText('Modelo 3D de Mesa')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Ver en 3D/ }));
    expect(screen.getByText('Cargando el visor…')).toBeInTheDocument();
    await flush();

    expect(screen.getByAltText('Modelo 3D de Mesa')).toHaveAttribute('src', '/m.glb');
    expect(screen.getByRole('button', { name: 'Ver el modelo 3D' })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Ver foto 1' }));

    expect(screen.queryByAltText('Modelo 3D de Mesa')).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Mesa' })).toBeInTheDocument();
  });

  it('usa la portada del modelo cuando el producto no tiene fotos', () => {
    renderViewer(model, []);

    expect(screen.getByRole('img', { name: 'Mesa' }).getAttribute('src')).toContain('poster.png');
  });

  it('sin fotos ni modelo no ofrece imagen, 3D ni realidad aumentada', () => {
    renderViewer(null, []);

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('el primer toque prepara el modelo y el segundo abre la cámara', async () => {
    renderViewer();

    const activateAR = await prepare(true);
    expect(screen.getByRole('status')).toHaveTextContent('El modelo ya está listo.');
    expect(activateAR).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Abrir la cámara' }));
    await flush();

    expect(activateAR).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('explica cuando el dispositivo no puede mostrar realidad aumentada', async () => {
    renderViewer();
    const activateAR = await prepare(false);

    fireEvent.click(screen.getByRole('button', { name: 'Abrir la cámara' }));
    await flush();

    expect(screen.getByRole('status')).toHaveTextContent('Este dispositivo no puede mostrar realidad aumentada.');
    expect(activateAR).not.toHaveBeenCalled();
  });

  it('se rinde con un mensaje si el modelo tarda demasiado en cargar', async () => {
    renderViewer();

    fireEvent.click(arButton());
    await flush();
    expect(screen.getByRole('button', { name: 'Preparando el modelo…' })).toBeDisabled();
    await flush(45_300);

    expect(screen.getByRole('status')).toHaveTextContent('El modelo tardó demasiado en cargar.');
    expect(screen.getByRole('button', { name: 'Ver en mi casa (AR)' })).toBeEnabled();
  });

  it('avisa que hay que abrir el navegador cuando se entra desde una app', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 Instagram 300');

    renderViewer();

    expect(screen.getByText(/abrí este link en tu navegador/)).toBeInTheDocument();
  });

  it('exige el proveedor del visor', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => render(<ArButton />)).toThrow('Falta <ViewerProvider>');
  });
});
