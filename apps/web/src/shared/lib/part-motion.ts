import type { ModelViewerElement } from '@/types/model-viewer';
import type { PartClip } from './glb-parts';

// Un pelo antes del final: si la animación arranca justo en el final, three.js
// la reinicia desde cero y el cierre no se vería.
const EDGE = 0.001;

/**
 * Abre (hacia adelante) o cierra (hacia atrás) una parte. Cada clip se agrega por
 * separado, así puertas y cajón se mueven de forma independiente; al terminar se
 * quedan en el último cuadro. Si todavía se está moviendo, da la vuelta desde donde está.
 */
export function movePart(
  viewer: ModelViewerElement,
  clip: PartClip,
  { open, duration, instant }: { open: boolean; duration: number; instant: boolean },
): void {
  const end = duration - EDGE;
  let time: number | undefined;
  if (instant) time = open ? end : EDGE;
  else if (!open && !viewer.appendedAnimations.includes(clip)) time = end;
  viewer.appendAnimation(clip, { repetitions: 1, timeScale: open ? 1 : -1, time });
}
