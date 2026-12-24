'use client';

import { useEffect, useRef, useState } from 'react';
import { hotspotPosition, type ModelPart, type PartClip, parseGlb, pickPart, readParts } from '@/shared/lib/glb-parts';
import { movePart } from '@/shared/lib/part-motion';
import type { ModelViewerElement } from '@/types/model-viewer';

const LABELS: Record<PartClip, { open: string; close: string }> = {
  puertas: { open: 'Abrir puertas', close: 'Cerrar puertas' },
  cajon: { open: 'Abrir cajón', close: 'Cerrar cajón' },
};

// Más movimiento o más tiempo que esto es un giro, no un toque.
const TAP_DISTANCE = 8;
const TAP_MS = 500;

/**
 * Puertas y cajón que se abren tocándolos sobre el modelo. Va como hijo de
 * <model-viewer>; si el archivo no trae esos movimientos, no hace nada.
 */
export function ModelParts({ viewer, src }: { viewer: ModelViewerElement | null; src: string }) {
  const [parts, setParts] = useState<ModelPart[]>([]);
  const [open, setOpen] = useState<Partial<Record<PartClip, boolean>>>({});
  // Los eventos del visor necesitan el estado actual sin volver a suscribirse.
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

  // Recién con el modelo cargado se lee el archivo: el navegador ya lo tiene en caché.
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
        // Si no se puede leer, el modelo se sigue viendo como siempre.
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
    // model-viewer recentra la cámara al tocar; acá el toque es para abrir.
    viewer.disableTap = true;

    let start: { id: number; x: number; y: number; time: number } | null = null;
    const onDown = (event: PointerEvent) => {
      // Un segundo dedo es zoom, no un toque.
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
      // Los botones (los nuestros y el de AR) ya tienen su propio click.
      if (event.composedPath().some((node) => node instanceof Element && node.matches('button, a'))) return;
      const hit = viewer.positionAndNormalFromPoint(event.clientX, event.clientY);
      if (!hit) return;
      const clip = pickPart(parts, hit.position, (item) => !!openRef.current[item]);
      if (clip) toggleRef.current(clip);
    };
    const onCancel = () => {
      start = null;
    };
    // Terminado el movimiento se frena el mezclador para no redibujar sin necesidad.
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
        // Queda donde estaba la pieza cerrada: el mismo lugar abre y cierra.
        data-position={hotspotPosition(part.closed)}
        data-normal="0m 0m 1m"
        // El texto ya dice qué hace el botón: sumarle aria-pressed lo anunciaría dos veces.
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
