import { describe, expect, it, vi } from 'vitest';
import type { ModelViewerElement } from '@/types/model-viewer';
import { movePart } from '../part-motion';

function fakeViewer(moving: string[] = []) {
  const appendAnimation = vi.fn();
  return { viewer: { appendedAnimations: moving, appendAnimation } as unknown as ModelViewerElement, appendAnimation };
}

describe('movePart', () => {
  it('abre hacia adelante desde donde está', () => {
    const { viewer, appendAnimation } = fakeViewer();
    movePart(viewer, 'cajon', { open: true, duration: 1, instant: false });
    expect(appendAnimation).toHaveBeenCalledWith('cajon', { repetitions: 1, timeScale: 1, time: undefined });
  });

  it('cierra desde el final si ya había terminado de abrir', () => {
    const { viewer, appendAnimation } = fakeViewer();
    movePart(viewer, 'cajon', { open: false, duration: 1, instant: false });
    expect(appendAnimation).toHaveBeenCalledWith('cajon', { repetitions: 1, timeScale: -1, time: 0.999 });
  });

  it('da la vuelta sin saltar si todavía se está moviendo', () => {
    const { viewer, appendAnimation } = fakeViewer(['cajon']);
    movePart(viewer, 'cajon', { open: false, duration: 1, instant: false });
    expect(appendAnimation).toHaveBeenCalledWith('cajon', { repetitions: 1, timeScale: -1, time: undefined });
  });

  it('con movimiento reducido va directo al final', () => {
    const { viewer, appendAnimation } = fakeViewer();
    movePart(viewer, 'puertas', { open: false, duration: 1, instant: true });
    expect(appendAnimation).toHaveBeenCalledWith('puertas', { repetitions: 1, timeScale: -1, time: 0.001 });
  });
});
