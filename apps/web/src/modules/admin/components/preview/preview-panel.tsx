'use client';

import type { ProductDetailDto } from '@cva/shared';
import { useRef, useState } from 'react';
import { PREVIEW_SCENES, type PreviewScene } from '@/modules/preview/protocol';
import { usePreviewFrame } from '../../hooks/use-preview-frame';
import { DEVICES, type Device, PreviewFrame } from './preview-frame';
import { PreviewLoading } from './preview-loading';
import { SceneNotice } from './scene-notice';

/** What the preview needs from the editor. */
export interface PreviewProps {
  /** Product as the store would show it with the current form values. */
  draft: ProductDetailDto;
  /** Creation date of the saved product, or `undefined` for a new one. */
  createdAt?: string;
  /** Turns the "Destacado" switch on. */
  onFeature(): void;
}

/**
 * Scene tabs, device toggle, and the live storefront preview.
 *
 * @returns Column filling its parent's height.
 */
export function PreviewPanel({ draft, createdAt, onFeature }: PreviewProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [scene, setScene] = useState<PreviewScene>('portada');
  const [device, setDevice] = useState<Device>('phone');
  // Only a saved product has customer photos to load.
  const src = createdAt ? `/vista-previa?producto=${encodeURIComponent(draft.id)}` : '/vista-previa';
  // Retrying remounts the iframe.
  const [attempt, setAttempt] = useState(0);
  const frameKey = `${src}#${attempt}`;
  const { rendered, reason, onLoad } = usePreviewFrame({ frame, scene, draft, createdAt, frameKey });

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div className="grid grid-cols-4 gap-1 rounded-xl bg-tint p-1" role="tablist" aria-label="Escena">
        {PREVIEW_SCENES.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={scene === item.id}
            onClick={() => setScene(item.id)}
            className={`min-h-11 min-w-0 cursor-pointer rounded-lg px-1 text-[13px] font-semibold ${
              scene === item.id ? 'bg-ink text-white' : 'text-muted hover:text-ink'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="flex justify-center gap-4">
        {(Object.keys(DEVICES) as Device[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={device === key}
            onClick={() => setDevice(key)}
            className={`min-h-11 min-w-16 cursor-pointer border-b-2 text-[13px] font-semibold ${
              device === key ? 'border-acc text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {DEVICES[key].label}
          </button>
        ))}
      </div>
      {reason && <SceneNotice scene={scene} reason={reason} onFeature={onFeature} />}
      <PreviewFrame key={attempt} frame={frame} device={device} src={src} onLoad={onLoad}>
        {!rendered && <PreviewLoading key={frameKey} onRetry={() => setAttempt((value) => value + 1)} />}
      </PreviewFrame>
    </div>
  );
}
