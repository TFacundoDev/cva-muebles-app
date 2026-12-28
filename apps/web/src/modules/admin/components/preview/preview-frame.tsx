'use client';

import { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react';

/** Simulated devices: the iframe has this exact viewport, so media queries follow it. */
export const DEVICES = {
  phone: { label: 'Celular', width: 390, height: 780 },
  desktop: { label: 'Compu', width: 1280, height: 860 },
} as const;

/** Identifier of a simulated device. */
export type Device = keyof typeof DEVICES;

/**
 * Preview iframe at the device's real size, scaled down to fit the available box.
 *
 * @returns Box filling its parent with the centered, scaled iframe.
 */
export function PreviewFrame({
  frame,
  device,
  src,
  onLoad,
  children,
}: {
  frame: RefObject<HTMLIFrameElement | null>;
  device: Device;
  src: string;
  onLoad(): void;
  /** Overlay drawn over the frame, at its visible size. */
  children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { width, height } = DEVICES[device];

  useEffect(() => {
    const element = box.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setSize(entry.contentRect));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Until the box is measured, assume the narrowest column that hosts the preview.
  const scale = size.width ? Math.min(1, size.width / width, size.height / height) : 320 / width;

  return (
    <div ref={box} className="relative min-h-0 flex-1">
      <div
        className="absolute left-1/2 top-0 -translate-x-1/2 overflow-hidden rounded-xl border border-line bg-bg"
        style={{ width: width * scale + 2, height: height * scale + 2 }}
      >
        <iframe
          ref={frame}
          src={src}
          title="Vista previa del producto en la tienda"
          onLoad={onLoad}
          className="absolute left-0 top-0 origin-top-left border-0"
          style={{ width, height, transform: `scale(${scale})` }}
        />
        {children}
      </div>
    </div>
  );
}
