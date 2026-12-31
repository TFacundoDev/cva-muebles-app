import type { ProductAdminDto } from '@cva/shared';
import Link from 'next/link';
import { productHref } from '@/modules/catalog/components/product-card';
import { Icon } from '@/shared/ui/ui';
import { ModelBadge } from '../model-badge';
import { StatusBadge } from '../status-badge';

/**
 * Back link, product name, publication and model status, and the editor's quick actions.
 *
 * @returns Editor header.
 */
export function EditorHeader({
  product,
  dirty,
  onPreview,
}: {
  /** Saved product, or `null` while creating one. */
  product: ProductAdminDto | null;
  /** Whether there are unsaved values. */
  dirty: boolean;
  /** Opens the full screen preview; only offered below `xl`. */
  onPreview(): void;
}) {
  return (
    <header className="flex flex-col gap-2">
      <Link href="/admin/productos" className="flex min-h-11 items-center gap-1 self-start text-[14px] text-acc">
        <Icon name="left" size={16} /> Productos
      </Link>
      <h1 className="break-words text-[30px] md:text-[40px]">{product?.name ?? 'Nuevo producto'}</h1>
      {product && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <StatusBadge status={product.status} />
          <ModelBadge status={product.modelAdmin?.status ?? null} />
          {product.status === 'published' && (
            <a
              href={productHref(product)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-11 items-center gap-1.5 text-[14px] font-semibold text-acc"
            >
              <Icon name="eye" size={16} /> Ver en la tienda
            </a>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={onPreview} className="btn btn-outline !min-h-11 xl:hidden">
          <Icon name="eye" size={18} /> Vista previa
        </button>
        <p role="status" className="text-[13px] font-semibold text-honey-ink">
          {dirty ? 'Cambios sin guardar' : ''}
        </p>
      </div>
    </header>
  );
}
