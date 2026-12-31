'use client';

import type { ProfileUpdate, UserDetailDto } from '@cva/shared';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/browser-client';
import { useApiData, useAuth } from '@/shared/auth/auth-context';
import { ADMIN_PATHS, deleteAdminUser, updateAdminUser } from '../services/admin.client';

/**
 * Loads one user and lets the owner edit or delete them.
 *
 * @param id - User identifier.
 * @returns Query state and actions.
 */
export function useAdminUser(id: string) {
  const { api } = useAuth();
  const router = useRouter();
  const user = useApiData<UserDetailDto>(ADMIN_PATHS.user(id));
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const deletingRef = useRef(false);

  /** Saves the name. Throws when the API rejects it. */
  async function save(values: ProfileUpdate): Promise<void> {
    user.setData(await updateAdminUser(api, id, values));
  }

  /** Deletes the user and goes back to the list. Stays busy meanwhile, so it cannot run twice. */
  async function remove(): Promise<boolean> {
    if (deletingRef.current) return false;
    deletingRef.current = true;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteAdminUser(api, id);
      router.push('/admin/usuarios');
      return true;
    } catch (cause) {
      setDeleteError(errorMessage(cause));
      deletingRef.current = false;
      setDeleting(false);
      return false;
    }
  }

  return { user: user.data, loading: user.loading, error: user.error, save, remove, deleting, deleteError };
}
