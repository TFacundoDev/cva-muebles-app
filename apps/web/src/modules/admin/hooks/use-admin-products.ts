'use client';

import type { Paginated, ProductAdminSummaryDto } from '@cva/shared';
import { useState } from 'react';
import { errorMessage } from '@/shared/api/browser-client';
import { useApiData, useAuth } from '@/shared/auth/auth-context';
import { ADMIN_PATHS, deleteAdminProduct, loadAllProducts, updateAdminProduct } from '../services/admin.client';

/**
 * Manages loading, visibility toggling, and deletion state for the admin products list.
 *
 * @returns Products query state, ids of rows being changed, status toggle, and delete confirmation handlers.
 */
export function useAdminProducts() {
  const { api } = useAuth();
  const products = useApiData<Paginated<ProductAdminSummaryDto>>(ADMIN_PATHS.products(), loadAllProducts);
  const [error, setError] = useState<string | null>(null);
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());
  const [pendingDelete, setPendingDelete] = useState<ProductAdminSummaryDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function run(id: string, action: () => Promise<unknown>) {
    setError(null);
    setBusyIds((current) => new Set(current).add(id));
    try {
      await action();
      await products.reload();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusyIds((current) => new Set([...current].filter((busy) => busy !== id)));
    }
  }

  const toggle = (product: ProductAdminSummaryDto) =>
    run(product.id, () =>
      updateAdminProduct(api, product.id, {
        status: product.status === 'published' ? 'hidden' : 'published',
      }),
    );

  const requestRemove = (product: ProductAdminSummaryDto) => {
    setPendingDelete(product);
  };

  const cancelRemove = () => {
    if (!deleting) setPendingDelete(null);
  };

  const confirmRemove = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await run(pendingDelete.id, () => deleteAdminProduct(api, pendingDelete.id));
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  };

  return {
    products,
    error,
    busyIds,
    toggle,
    pendingDelete,
    deleting,
    requestRemove,
    cancelRemove,
    confirmRemove,
  };
}
