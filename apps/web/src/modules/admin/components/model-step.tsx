'use client';

import { formatBytes, type ProductAdminDto } from '@cva/shared';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { Icon, Notice } from '@/shared/ui/ui';
import { useModelStep } from '../hooks/use-model-step';
import { ModelPreview } from './model-step/model-preview';
import { ModelUpload } from './model-step/model-upload';

/**
 * Editor step 3: upload the 3D model, a .glb that the API processes in the background.
 *
 * @returns 3D model preview, status notices, file picker, and delete dialog.
 */
export function ModelStep({
  product,
  onChange,
  onNext,
}: {
  /** Product currently being edited. */
  product: ProductAdminDto;
  /** Callback invoked to reload product data after model changes. */
  onChange(): Promise<void>;
  /** Callback invoked to advance to the preview and publish step. */
  onNext(): void;
}) {
  const {
    model,
    setModel,
    progress,
    error,
    working,
    hasDimensions,
    confirmingDelete,
    deleting,
    uploadModel,
    requestRemoveModel,
    cancelRemoveModel,
    confirmRemoveModel,
  } = useModelStep({ product, onChange });

  return (
    <div className="flex w-full max-w-[720px] flex-col gap-4">
      {!hasDimensions && (
        <Notice>
          Este producto no tiene las tres medidas cargadas. El modelo se va a publicar con el tamaño que traiga el
          archivo, que puede no ser el real. Cargalas en el paso 1 antes de subir el modelo.
        </Notice>
      )}

      {model && (
        <section className="card flex flex-col gap-4 p-4 md:flex-row xl:flex-col md:p-5">
          {model.glbUrl && (
            <ModelPreview
              key={model.glbUrl}
              productId={product.id}
              name={product.name}
              glbUrl={model.glbUrl}
              hasPoster={!!model.posterUrl}
              onPoster={setModel}
            />
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <h2 className="text-[19px]">
              {working ? 'Procesando el modelo…' : model.status === 'error' ? 'El último modelo falló' : 'Modelo publicado'}
            </h2>
            {model.sizeBytes ? <p className="text-[14px] text-muted">Pesa {formatBytes(model.sizeBytes)}</p> : null}
            {working && (
              <Notice>
                Lo estamos validando, ajustando al tamaño real y comprimiendo. Suele tardar menos de un minuto.
              </Notice>
            )}
            {model.status === 'error' && (
              <Notice kind="error">
                {model.error}
                {model.glbUrl && ' Sigue publicado el modelo anterior.'}
              </Notice>
            )}
            {model.status === 'ready' && model.warning && <Notice>{model.warning}</Notice>}
            {model.status === 'ready' && !model.warning && (
              <Notice kind="ok">Listo: se ve en la ficha y se puede probar en realidad aumentada.</Notice>
            )}
            {!working && (
              <div>
                <button type="button" onClick={requestRemoveModel} className="min-h-11 cursor-pointer text-[14px] text-acc hover:underline">
                  Quitar el modelo
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {error && <Notice kind="error">{error}</Notice>}

      <ModelUpload
        hasExistingModel={!!model?.glbUrl}
        working={working}
        progress={progress}
        onUpload={(file) => void uploadModel(file)}
      />

      <div>
        <button type="button" onClick={onNext} className="btn btn-outline !min-h-11">
          Seguir a publicar <Icon name="right" size={16} />
        </button>
      </div>

      <ConfirmDialog
        open={confirmingDelete}
        title="Quitar modelo 3D"
        message="¿Quitar el modelo 3D de este producto?"
        confirmLabel="Quitar"
        destructive
        busy={deleting}
        onConfirm={confirmRemoveModel}
        onCancel={cancelRemoveModel}
      />
    </div>
  );
}
