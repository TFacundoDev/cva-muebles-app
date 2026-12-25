'use client';

import { useEffect, useRef, useState } from 'react';
import { hotspotPosition, type ModelPart, type PartClip, parseGlb, pickPart, readParts } from '@/shared/lib/glb-parts';
import { movePart } from '@/shared/lib/part-motion';
import type { ModelViewerElement } from '@/types/model-viewer';

const LABELS: Record<PartClip, { open: string; close: string }> = {
  puertas: { open: 'Abrir puertas', close: 'Cerrar puertas' },
  cajon: { open: 'Abrir cajón', close: 'Cerrar cajón' },
};

// More movement or duration than this counts as an orbit drag, not a tap.
const TAP_DISTANCE = 8;
const TAP_MS = 500;

/**
 * Renders interactive door and drawer hotspots inside `<model-viewer>` and handles direct taps on parts.
 *
 * @remarks
 * Renders nothing when the `.glb` file does not expose matching animation clips.
 */
export function ModelParts({ viewer, src }: { viewer: ModelViewerElement | null; src: string }) {
  const [parts, setParts] = useState<ModelPart[]>([]);
  const [open, setOpen] = useState<Partial<Record<PartClip, boolean>>>({});
  // Viewer event listeners need the latest state without resubscribing.
  const openRef = useRef(open);
  const toggleRef = useRef<(clip: PartClip) => void>(() => {});

  toggleRef.current = (clip) => {
    const part = parts.find((item) => item.clip === clip);
    if (!viewer || !part) return;
    const next = !openRef.current[clip];
    openRef.current = { ...openRef.current, [clip]: next };
    setOpen(openRef.current);
    movePart(viewer, clip, {
      open: next,
      duration: part.duration,
      instant: !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    });
  };

  // Read the file only after the model loads so the browser already has it cached.
  useEffect(() => {
    if (!viewer) return;
    let cancelled = false;
    async function read() {
      try {
        const response = await fetch(src, { cache: 'force-cache' });
        if (!response.ok) return;
        const { json, bin } = parseGlb(await response.arrayBuffer());
        if (!cancelled) setParts(readParts(json, bin));
      } catch {
        // If unreadable, the model still renders normally.
      }
    }
    openRef.current = {};
    setOpen({});
    setParts([]);
    if (viewer.loaded) void read();
    viewer.addEventListener('load', read);
    return () => {
      cancelled = true;
      viewer.removeEventListener('load', read);
    };
  }, [viewer, src]);

  useEffect(() => {
    if (!viewer || parts.length === 0) return;
    // model-viewer recenters the camera on tap; here tapping opens parts instead.
    viewer.disableTap = true;

    let start: { id: number; x: number; y: number; time: number } | null = null;
    const onDown = (event: PointerEvent) => {
      // A second finger is pinch-zoom, not a tap.
      start = event.isPrimary
        ? { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp }
        : null;
    };
    const onUp = (event: PointerEvent) => {
      const down = start;
      start = null;
      if (!down || down.id !== event.pointerId || event.button !== 0) return;
      if (Math.hypot(event.clientX - down.x, event.clientY - down.y) > TAP_DISTANCE) return;
      if (event.timeStamp - down.time > TAP_MS) return;
      // Buttons (ours and the AR button) already handle their own click.
      if (event.composedPath().some((node) => node instanceof Element && node.matches('button, a'))) return;
      const hit = viewer.positionAndNormalFromPoint(event.clientX, event.clientY);
      if (!hit) return;
      const clip = pickPart(parts, hit.position, (item) => !!openRef.current[item]);
      if (clip) toggleRef.current(clip);
    };
    const onCancel = () => {
      start = null;
    };
    // Pause the animation mixer once motion finishes to avoid unnecessary redraws.
    const onFinished = () => {
      if (viewer.appendedAnimations.length === 0) viewer.pause();
    };

    viewer.addEventListener('pointerdown', onDown);
    viewer.addEventListener('pointerup', onUp);
    viewer.addEventListener('pointercancel', onCancel);
    viewer.addEventListener('finished', onFinished);
    return () => {
      viewer.disableTap = false;
      viewer.removeEventListener('pointerdown', onDown);
      viewer.removeEventListener('pointerup', onUp);
      viewer.removeEventListener('pointercancel', onCancel);
      viewer.removeEventListener('finished', onFinished);
    };
  }, [viewer, parts]);

  return parts.map((part) => {
    const isOpen = !!open[part.clip];
    const label = LABELS[part.clip][isOpen ? 'close' : 'open'];
    return (
      <button
        key={part.clip}
        type="button"
        slot={`hotspot-${part.clip}`}
        // Anchored where the closed piece sat: the same spot both opens and closes it.
        data-position={hotspotPosition(part.closed)}
        data-normal="0m 0m 1m"
        // The label already conveys state; adding aria-pressed would announce it twice.
        aria-label={label}
        data-open={isOpen ? 'true' : 'false'}
        onClick={() => toggleRef.current(part.clip)}
        className="group flex h-8 w-8 items-center justify-center rounded-full"
      >
        <span
          aria-hidden="true"
          className="h-3.5 w-3.5 rounded-full border-2 border-ink bg-white/80 group-data-[open=true]:bg-acc"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-full hidden -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-2.5 py-1 text-[12px] font-semibold text-white group-focus-visible:block"
        >
          {label}
        </span>
      </button>
    );
  });
}
