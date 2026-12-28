'use client';

import type { ProductAdminDto } from '@cva/shared';
import { Icon, Notice } from '@/shared/ui/ui';
import { type StepId, useProductPublishStep } from '../../hooks/use-product-editor';

/**
 * Editor step 4: readiness checklist and product publishing.
 *
 * @returns Checklist linking pending items to their step, and the publish or hide action.
 */
export function PublishStep({
  product,
  dirty,
  onChange,
  onBeforePublish,
  onGoTo,
}: {
  /** Product to publish or hide. */
  product: ProductAdminDto;
  /** Whether the details form has unsaved changes, which are saved along with publishing. */
  dirty: boolean;
  /** Callback invoked with the updated product DTO after a status change. */
  onChange(product: ProductAdminDto): void;
  /** Saves pending changes, or resolves to `false` to cancel publishing. */
  onBeforePublish(): Promise<boolean>;
  /** Opens the step that completes a pending item. */
  onGoTo(step: StepId): void;
}) {
  const { busy, error, checks, setStatus } = useProductPublishStep({ product, onChange, onBeforePublish });
  const published = product.status === 'published';

  return (
    <div className="flex w-full max-w-[720px] flex-col gap-4">
      <ul className="card divide-y divide-line px-4 md:px-5">
        {checks.map(([done, good, bad, step]) => (
          <li key={good} className="flex min-h-14 items-center gap-3 py-2 text-[15px]">
            <span
              className={`flex h-7 w-7 flex-none items-center justify-center rounded-full ${
                done ? 'bg-pine-soft text-pine' : 'bg-honey-soft text-honey-ink'
              }`}
            >
              <Icon name={done ? 'check' : 'alert'} size={15} />
            </span>
            <span className="min-w-0 flex-1">{done ? good : bad}</span>
            {!done && (
              <button
                type="button"
                onClick={() => onGoTo(step)}
                aria-label={`Completar: ${bad}`}
                className="min-h-11 flex-none cursor-pointer text-[14px] font-semibold text-acc underline"
              >
                Completar
              </button>
            )}
          </li>
        ))}
      </ul>

      <div className="card flex flex-col gap-3 p-4 md:p-5">
        <p className="text-[15px]">
          {published
            ? 'Se ve en la tienda.'
            : product.status === 'hidden'
              ? 'Está cargado pero no se muestra.'
              : 'Todavía no se ve en la tienda.'}
        </p>
        {error && <Notice kind="error">{error}</Notice>}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {published ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void setStatus('hidden')}
              className="btn btn-outline !min-h-12"
            >
              <Icon name="eye-off" size={18} /> Ocultar
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void setStatus('published')}
              className="btn btn-primary !min-h-12"
            >
              {dirty ? 'Guardar y publicar' : 'Publicar en la tienda'}
            </button>
          )}
          {product.status !== 'draft' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void setStatus('draft')}
              className="min-h-11 cursor-pointer px-3 text-[14px] font-semibold text-muted underline disabled:opacity-50"
            >
              Pasar a borrador
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
