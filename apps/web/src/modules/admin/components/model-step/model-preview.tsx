'use client';

import type { ModelAdminDto } from '@cva/shared';
import { useModelPreview } from '../../hooks/use-model-step';

/**
 * Muestra el modelo publicado y saca la foto de portada desde el propio visor,
 * así el servidor no tiene que dibujar nada.
 */
export function ModelPreview({
  productId,
  name,
  glbUrl,
  hasPoster,
  onPoster,
}: {
  productId: string;
  name: string;
  glbUrl: string;
  hasPoster: boolean;
  onPoster(model: ModelAdminDto): void;
}) {
  const { ready, state, capture, setViewer } = useModelPreview({ productId, hasPoster, onSaved: onPoster });

  return (
    <div className="flex w-full flex-none flex-col gap-2 md:w-[300px]">
      <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-tint">
        {ready ? (
          <model-viewer ref={setViewer} src={glbUrl} alt={`Modelo 3D de ${name}`} camera-controls touch-action="pan-y" shadow-intensity="1" interaction-prompt="none" />
        ) : (
          <span className="text-[14px] text-muted">Cargando el visor…</span>
        )}
      </div>
      <button type="button" disabled={state === 'saving'} onClick={() => void capture()} className="text-left text-[14px] text-acc hover:underline disabled:opacity-50">
        {state === 'saving' ? 'Guardando la portada…' : 'Usar esta vista como portada del modelo'}
      </button>
      {state === 'saved' && <span className="text-[13px] text-muted">Portada guardada.</span>}
      {state === 'error' && <span className="text-[13px] text-muted">No se pudo guardar la portada. Probá de nuevo.</span>}
    </div>
  );
}
