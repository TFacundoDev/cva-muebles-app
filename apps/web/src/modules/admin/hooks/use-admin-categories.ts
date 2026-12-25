'use client';

import type { CategoryDto } from '@cva/shared';
import { type FormEvent, useState } from 'react';
import { errorMessage } from '@/shared/api/browser-client';
import { useApiData, useAuth } from '@/shared/auth/auth-context';
import {
  ADMIN_PATHS,
  createAdminCategory,
  deleteAdminCategory,
  updateAdminCategory,
} from '../services/admin.client';

/**
 * Manages state and CRUD actions for catalog categories in the admin panel.
 *
 * @returns Categories query state, form state, and create/rename/reorder/delete actions.
 */
export function useAdminCategories() {
  const { api } = useAuth();
  const categories = useApiData<CategoryDto[]>(ADMIN_PATHS.categories);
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
    if (!editing) return;
    return run(async () => {
      await updateAdminCategory(api, editing.id, { name: editing.name.trim() });
      setEditing(null);
    });
  };

  /** Swaps the order of two adjacent categories. */
  const move = (index: number, step: -1 | 1) => {
    const reordered = [...list];
    const [item] = reordered.splice(index, 1);
    reordered.splice(index + step, 0, item);
    return run(() =>
      Promise.all(
        reordered.map((category, position) =>
          category.sortOrder === position
            ? null
            : updateAdminCategory(api, category.id, { sortOrder: position }),
        ),
      ),
    );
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
