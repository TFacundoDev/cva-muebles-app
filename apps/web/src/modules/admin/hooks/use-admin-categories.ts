'use client';

import type { CategoryDto, Paginated, ProductAdminSummaryDto } from '@cva/shared';
import { type FormEvent, useMemo, useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/browser-client';
import { useApiData, useAuth } from '@/shared/auth/auth-context';
import {
  ADMIN_PATHS,
  createAdminCategory,
  deleteAdminCategory,
  loadAllProducts,
  updateAdminCategory,
} from '../services/admin.client';
import { groupByCategory } from '../utils/category-furniture';

/**
 * Manages state and CRUD actions for catalog categories in the admin panel.
 *
 * @returns Categories query state, furniture per category (`null` while unavailable),
 * form state, and create/rename/reorder/delete actions.
 */
export function useAdminCategories() {
  const { api } = useAuth();
  const categories = useApiData<CategoryDto[]>(ADMIN_PATHS.categories);
  const products = useApiData<Paginated<ProductAdminSummaryDto>>(ADMIN_PATHS.products(), loadAllProducts);
  const items = products.data?.items;
  const furniture = useMemo(() => (items ? groupByCategory(items) : null), [items]);
  const [moving, setMoving] = useState(false);
  // State updates too late to stop a second click in the same frame.
  const movingRef = useRef(false);
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CategoryDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
      await categories.reload();
    } catch (cause) {
      setError(errorMessage(cause));
      // A partly applied change must not leave a stale list behind.
      await categories.reload();
    }
  }

  const list = categories.data ?? [];

  const create = (event?: FormEvent) => {
    event?.preventDefault();
    if (!name.trim()) return;
    return run(async () => {
      await createAdminCategory(api, name.trim());
      setName('');
    });
  };

  const rename = (event?: FormEvent) => {
    event?.preventDefault();
    if (!editing?.name.trim()) return;
    return run(async () => {
      await updateAdminCategory(api, editing.id, { name: editing.name.trim() });
      setEditing(null);
    });
  };

  /** Swaps the order of two adjacent categories. Ignored while another swap is being saved. */
  const move = async (index: number, step: -1 | 1) => {
    const target = index + step;
    if (movingRef.current || target < 0 || target >= list.length) return;
    movingRef.current = true;
    setMoving(true);
    const reordered = [...list];
    const [item] = reordered.splice(index, 1);
    reordered.splice(target, 0, item);
    await run(() =>
      Promise.all(
        reordered.map((category, position) =>
          category.sortOrder === position ? null : updateAdminCategory(api, category.id, { sortOrder: position }),
        ),
      ),
    );
    movingRef.current = false;
    setMoving(false);
  };

  const requestRemove = (category: CategoryDto) => {
    setPendingDelete(category);
  };

  const cancelRemove = () => {
    if (!deleting) setPendingDelete(null);
  };

  const confirmRemove = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await run(() => deleteAdminCategory(api, pendingDelete.id));
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  };

  return {
    categories,
    furniture,
    moving,
    name,
    setName,
    editing,
    setEditing,
    error,
    create,
    rename,
    move,
    pendingDelete,
    deleting,
    requestRemove,
    cancelRemove,
    confirmRemove,
  };
}
