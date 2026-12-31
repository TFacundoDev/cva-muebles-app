import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseGlb, pickPart, readParts } from '@/shared/lib/glb-parts';
import { movePart } from '@/shared/lib/part-motion';
import type { ModelViewerElement } from '@/types/model-viewer';
import { ModelParts } from '../model-parts';

vi.mock('@/shared/lib/glb-parts', () => ({
  parseGlb: vi.fn(),
  readParts: vi.fn(),
  pickPart: vi.fn(),
  hotspotPosition: () => '0m 0m 0m',
}));
vi.mock('@/shared/lib/part-motion', () => ({ movePart: vi.fn() }));

const parts = [
  { clip: 'puertas', duration: 1, closed: [] },
  { clip: 'cajon', duration: 2, closed: [] },
];
const fetchMock = vi.fn();

function makeViewer(loaded = true) {
  const element = Object.assign(document.createElement('div'), {
    loaded,
    disableTap: false,
    pause: vi.fn(),
    appendedAnimations: [] as string[],
    positionAndNormalFromPoint: vi.fn(() => ({ position: { x: 0, y: 0, z: 0 } })),
  });
  return { element, viewer: element as unknown as ModelViewerElement };
}

function tap(target: Element, move = 0) {
  const base = { pointerId: 1, isPrimary: true, button: 0 };
  fireEvent.pointerDown(target, { ...base, clientX: 10, clientY: 10 });
  fireEvent.pointerUp(target, { ...base, clientX: 10 + move, clientY: 10 });
}

describe('ModelParts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(parseGlb).mockReturnValue({ json: {}, bin: null });
    vi.mocked(readParts).mockReturnValue(parts as never);
    vi.mocked(pickPart).mockReturnValue('cajon');
    fetchMock.mockResolvedValue(new Response('glb'));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('ofrece un botón por cada parte móvil', async () => {
    const { viewer } = makeViewer();

    render(<ModelParts viewer={viewer} src="/model.glb" />);

    expect(await screen.findByRole('button', { name: 'Abrir puertas' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir cajón' })).toBeInTheDocument();
  });

  it('abre y cierra una parte cambiando el nombre del botón', async () => {
    const { viewer } = makeViewer();
    render(<ModelParts viewer={viewer} src="/model.glb" />);

    await userEvent.click(await screen.findByRole('button', { name: 'Abrir puertas' }));

    expect(movePart).toHaveBeenLastCalledWith(viewer, 'puertas', { open: true, duration: 1, instant: false });
    expect(screen.getByRole('button', { name: 'Abrir cajón' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Cerrar puertas' }));

    expect(movePart).toHaveBeenLastCalledWith(viewer, 'puertas', { open: false, duration: 1, instant: false });
    expect(screen.getByRole('button', { name: 'Abrir puertas' })).toBeInTheDocument();
  });

  it('mueve la parte sin animación si la persona pidió reducir el movimiento', async () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    const { viewer } = makeViewer();
    render(<ModelParts viewer={viewer} src="/model.glb" />);

    await userEvent.click(await screen.findByRole('button', { name: 'Abrir cajón' }));

    expect(movePart).toHaveBeenCalledWith(viewer, 'cajon', { open: true, duration: 2, instant: true });
    vi.restoreAllMocks();
  });

  it('espera a que el modelo cargue antes de leer el archivo', async () => {
    const { element, viewer } = makeViewer(false);
    render(<ModelParts viewer={viewer} src="/model.glb" />);
    expect(fetchMock).not.toHaveBeenCalled();

    act(() => {
      element.dispatchEvent(new Event('load'));
    });

    expect(await screen.findByRole('button', { name: 'Abrir puertas' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/model.glb', { cache: 'force-cache' });
  });

  it('no muestra botones cuando nada se mueve', async () => {
    vi.mocked(readParts).mockReturnValue([]);
    const { viewer } = makeViewer();

    render(<ModelParts viewer={viewer} src="/model.glb" />);

    await waitFor(() => expect(readParts).toHaveBeenCalled());
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('no muestra botones si el archivo no se puede descargar', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 404 }));
    const { viewer } = makeViewer();

    render(<ModelParts viewer={viewer} src="/model.glb" />);

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(parseGlb).not.toHaveBeenCalled();
  });

  it('no muestra botones ni rompe si el archivo es ilegible', async () => {
    vi.mocked(parseGlb).mockImplementation(() => {
      throw new Error('bad glb');
    });
    const { viewer } = makeViewer();

    render(<ModelParts viewer={viewer} src="/model.glb" />);

    await waitFor(() => expect(parseGlb).toHaveBeenCalled());
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('no muestra botones mientras no hay visor', () => {
    render(<ModelParts viewer={null} src="/model.glb" />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('abre la parte que se toca sobre el modelo, pero no al arrastrar para girar', async () => {
    const { element, viewer } = makeViewer();
    render(<ModelParts viewer={viewer} src="/model.glb" />);
    await screen.findByRole('button', { name: 'Abrir cajón' });

    act(() => tap(element, 40));
    expect(movePart).not.toHaveBeenCalled();

    act(() => tap(element));
    expect(screen.getByRole('button', { name: 'Cerrar cajón' })).toBeInTheDocument();
  });

  it('detiene la animación al terminar solo si no queda ninguna en curso', async () => {
    const { element, viewer } = makeViewer();
    const view = render(<ModelParts viewer={viewer} src="/model.glb" />);
    await screen.findByRole('button', { name: 'Abrir puertas' });
    expect(element.disableTap).toBe(true);

    element.appendedAnimations.push('cajon');
    element.dispatchEvent(new Event('finished'));
    expect(element.pause).not.toHaveBeenCalled();
    element.appendedAnimations.length = 0;
    element.dispatchEvent(new Event('finished'));
    expect(element.pause).toHaveBeenCalledTimes(1);

    view.unmount();
    expect(element.disableTap).toBe(false);
  });
});
