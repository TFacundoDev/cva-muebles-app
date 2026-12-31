import type { ModelViewerElement } from '@/types/model-viewer';
import type { PartClip } from './glb-parts';

// Slightly before the end: starting the animation right at the end causes
// three.js to restart from zero, hiding the closing motion.
const EDGE = 0.001;

/**
 * Animates an interactive furniture part forward (open) or in reverse (close).
 *
 * @remarks
 * Each clip is appended separately so doors and drawers move independently; when finished
 * they hold on the last frame, and if still moving they reverse from their current time.
 *
 * @param viewer - Active `<model-viewer>` element.
 * @param clip - Animation clip identifier to animate.
 * @param options - Target open state, clip duration in seconds, and reduced-motion flag.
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
