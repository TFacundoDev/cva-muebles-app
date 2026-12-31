'use client';

import Link from 'next/link';
import { Suspense } from 'react';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { Notice } from '@/shared/ui/ui';
import { ProductSkeleton } from '../components/products/product-skeleton';
import { ProductsBrowser } from '../components/products/products-browser';
import { useAdminProducts } from '../hooks/use-admin-products';

/**
 * Admin products listing view with filters, status toggling, and product deletion.
 *
 * @returns Page header, filterable product list, and delete confirmation dialog.
 */
export function AdminProductsView() {
  const { products, error, busyIds, toggle, pendingDelete, deleting, requestRemove, cancelRemove, confirmRemove } =
    useAdminProducts();

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="min-w-0 text-[34px] md:text-[40px]">Productos</h1>
        <Link href="/admin/productos/nuevo" className="btn btn-primary min-h-11 flex-none">
          <span>
            Nuevo <span className="max-[420px]:sr-only">producto</span>
          </span>
        </Link>
      </div>

      {(error ?? products.error) && <Notice kind="error">{error ?? products.error}</Notice>}

      {products.loading ? (
        <ProductSkeleton />
      ) : (
        products.data && (
          <Suspense fallback={<ProductSkeleton />}>
            <ProductsBrowser
              products={products.data.items}
              busyIds={busyIds}
              onToggle={(product) => void toggle(product)}
              onRemove={requestRemove}
            />
          </Suspense>
        )
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Borrar producto"
        message={
          pendingDelete
            ? `¿Borrar "${pendingDelete.name}"? También se borran sus fotos y su modelo 3D. No se puede deshacer.`
            : ''
        }
        confirmLabel="Borrar"
        destructive
        busy={deleting}
        onConfirm={confirmRemove}
        onCancel={cancelRemove}
      />
    </>
  );
}
