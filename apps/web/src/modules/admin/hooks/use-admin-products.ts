'use client';

import type { Paginated, ProductAdminSummaryDto } from '@cva/shared';
import { type FormEvent, useState } from 'react';
import { errorMessage } from '@/shared/api/browser-client';
import { useApiData, useAuth } from '@/shared/auth/auth-context';
import { ADMIN_PATHS, deleteAdminProduct, updateAdminProduct } from '../services/admin.client';

/**
 * Manages search, visibility toggling, and deletion state for the admin products list.
 *
 * @returns Products query state, search controls, status toggle, and delete confirmation handlers.
 */
export function useAdminProducts() {
  const { api } = useAuth();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const products = useApiData<Paginated<ProductAdminSummaryDto>>(ADMIN_PATHS.products(query));
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ProductAdminSummaryDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
      await products.reload();
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setQuery(search.trim());
  };

  const toggle = (product: ProductAdminSummaryDto) =>
    run(() =>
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
      await run(() => deleteAdminProduct(api, pendingDelete.id));
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  };

  return {
    products,
    search,
    setSearch,
    query,
    error,
    submitSearch,
    toggle,
    pendingDelete,
    deleting,
    requestRemove,
    cancelRemove,
    confirmRemove,
  };
}
