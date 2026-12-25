'use client';

import type { ModelAdminDto } from '@cva/shared';
import { useCallback, useState } from 'react';
import { ModelParts } from '@/shared/ui/model-parts';
import type { ModelViewerElement } from '@/types/model-viewer';
import { useModelPreview } from '../../hooks/use-model-step';

/**
 * Displays the published model and captures the cover poster directly from the
 * viewer itself so the server does not need to render anything.
 *
 * @returns Interactive 3D model viewer with cover poster capture button.
 */
export function ModelPreview({
  productId,
  name,
  glbUrl,
  hasPoster,
  onPoster,
}: {
  /** Identifier of the product owning this model. */
  productId: string;
  /** Product display name used for accessible viewer alt text. */
  name: string;
  /** Public or signed URL of the `.glb` model file. */
  glbUrl: string;
  /** Whether a poster image has already been saved for the model. */
  hasPoster: boolean;
  /** Callback invoked with the updated model DTO after saving a poster. */
  onPoster(model: ModelAdminDto): void;
}) {
  const { ready, state, capture, setViewer } = useModelPreview({ productId, hasPoster, onSaved: onPoster });
  const [viewer, setElement] = useState<ModelViewerElement | null>(null);
  const attach = useCallback(
    (element: ModelViewerElement | null) => {
      setViewer(element);
      setElement(element);
    },
    [setViewer],
  );

  return (
    <div className="flex w-full flex-none flex-col gap-2 md:w-[300px]">
      <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-tint">
        {ready ? (
          <model-viewer
            ref={attach}
            src={glbUrl}
            alt={`Modelo 3D de ${name}`}
            camera-controls
            touch-action="pan-y"
            shadow-intensity="1"
            interaction-prompt="none"
          >
            <ModelParts viewer={viewer} src={glbUrl} />
          </model-viewer>
        ) : (
          <span className="text-[14px] text-muted">Cargando el visor…</span>
        )}
      </div>
      <button
        type="button"
        disabled={state === 'saving'}
        onClick={() => void capture()}
        className="text-left text-[14px] text-acc hover:underline disabled:opacity-50"
      >
        {state === 'saving' ? 'Guardando la portada…' : 'Usar esta vista como portada del modelo'}
      </button>
      {state === 'saved' && <span className="text-[13px] text-muted">Portada guardada.</span>}
      {state === 'error' && (
        <span className="text-[13px] text-muted">No se pudo guardar la portada. Probá de nuevo.</span>
      )}
    </div>
  );
}
