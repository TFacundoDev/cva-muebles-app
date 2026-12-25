'use client';

import {
  formatDimensions,
  type ProductAdminDto,
  PRODUCT_STATUS_LABELS,
} from '@cva/shared';
import Image from 'next/image';
import { Icon, Notice } from '@/shared/ui/ui';
import { useProductPublishStep } from '../../hooks/use-product-editor';

/**
 * Editor step 4: preview, checklist, and product publishing.
 *
 * @returns Storefront card preview, readiness checklist, and status transition buttons.
 */
export function PublishStep({
  product,
  onChange,
}: {
  /** Product to preview and publish or hide. */
  product: ProductAdminDto;
  /** Callback invoked with the updated product DTO after a status change. */
  onChange(product: ProductAdminDto): void;
}) {
  const { busy, error, checks, publicUrl, setStatus } = useProductPublishStep({ product, onChange });

  return (
    <div className="flex flex-col gap-6 md:flex-row md:items-start md:gap-10">
      <div className="w-full max-w-[300px]">
        <p className="mb-2 text-[13px] text-muted">Así se ve en el catálogo:</p>
        <div className="flex flex-col gap-3">
          <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-tint">
            {product.coverUrl ? (
              <Image
                src={product.coverUrl}
                alt={product.name}
                width={300}
                height={300}
                unoptimized
                className="h-[76%] w-[76%] object-contain"
              />
            ) : (
              <Icon name="photo" size={40} className="text-line" />
            )}
            {product.has3d && (
              <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-ink px-2.5 py-1 text-[12px] font-semibold text-white">
                <Icon name="cube" size={14} /> 3D · AR
              </span>
            )}
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[14px]">{product.name}</span>
            <span className="text-[13px] text-muted">
              {product.category.name}
              {formatDimensions(product.widthCm, product.depthCm, product.heightCm) &&
                ` · ${formatDimensions(product.widthCm, product.depthCm, product.heightCm)}`}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-5">
        <ul className="flex flex-col gap-2.5">
          {checks.map(([ok, good, bad]) => (
            <li key={good} className="flex items-start gap-3 text-[15px]">
              <Icon name={ok ? 'check' : 'alert'} size={20} className={ok ? 'text-acc' : 'text-muted'} />
              <span className={ok ? '' : 'text-muted'}>{ok ? good : bad}</span>
            </li>
          ))}
        </ul>

        <p>
          Estado actual: <b className="font-medium">{PRODUCT_STATUS_LABELS[product.status]}</b>
          {product.status === 'draft' && <span className="text-muted"> — todavía no se ve en la tienda.</span>}
          {product.status === 'hidden' && <span className="text-muted"> — está cargado pero no se muestra.</span>}
        </p>
        {error && <Notice kind="error">{error}</Notice>}

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {product.status !== 'published' ? (
            <button type="button" disabled={busy} onClick={() => void setStatus('published')} className="btn btn-primary">
              Publicar en la tienda
            </button>
          ) : (
            <>
              <a href={publicUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                <Icon name="eye" size={18} /> Ver en la tienda
              </a>
              <button type="button" disabled={busy} onClick={() => void setStatus('hidden')} className="btn btn-outline">
                Ocultar
              </button>
            </>
          )}
          {product.status !== 'draft' && (
            <button type="button" disabled={busy} onClick={() => void setStatus('draft')} className="btn btn-outline">
              Pasar a borrador
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
