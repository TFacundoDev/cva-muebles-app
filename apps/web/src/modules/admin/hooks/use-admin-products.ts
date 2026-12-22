'use client';

import type { Paginated, ProductAdminSummaryDto } from '@cva/shared';
import { type FormEvent, useState } from 'react';
import { errorMessage } from '@/shared/api/browser-client';
import { useApiData, useAuth } from '@/shared/auth/auth-context';
import { ADMIN_PATHS, deleteAdminProduct, updateAdminProduct } from '../services/admin.client';

/** Estado y acciones CRUD para el listado de productos del panel. */
export function useAdminProducts() {
  const { api } = useAuth();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const products = useApiData<Paginated<ProductAdminSummaryDto>>(ADMIN_PATHS.products(query));
  const [error, setError] = useState<string | null>(null);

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

  const remove = (product: ProductAdminSummaryDto) => {
    if (!window.confirm(`¿Borrar "${product.name}"? También se borran sus fotos y su modelo 3D. No se puede deshacer.`)) return;
    return run(() => deleteAdminProduct(api, product.id));
  };

  return { products, search, setSearch, query, error, submitSearch, toggle, remove };
}
