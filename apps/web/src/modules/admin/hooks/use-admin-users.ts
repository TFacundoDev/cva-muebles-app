'use client';

import type { UserAdminDto, UserCreate } from '@cva/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useApiData, useAuth } from '@/shared/auth/auth-context';
import { ADMIN_PATHS, createAdminUser } from '../services/admin.client';
import { countUsers, selectUsers, type UserFilter } from '../utils/user-list';

/**
 * Loads the registered accounts, narrows them by search and filter, and adds new ones.
 *
 * @returns Query state, search and filter bindings, visible users, counts per filter, and `create`.
 */
export function useAdminUsers() {
  const { api } = useAuth();
  const router = useRouter();
  const users = useApiData<UserAdminDto[]>(ADMIN_PATHS.users);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<UserFilter>('todos');
  const all = users.data ?? [];

  function clear() {
    setQuery('');
    setFilter('todos');
  }

  /** Adds a user and opens their page. Throws when the API rejects the values. */
  async function create(values: UserCreate): Promise<void> {
    const user = await createAdminUser(api, values);
    router.push(`/admin/usuarios/${user.id}`);
  }

  return {
    loading: users.loading,
    error: users.error,
    loaded: users.data !== null,
    total: all.length,
    visible: selectUsers(all, query, filter),
    counts: users.data ? countUsers(all, query) : null,
    query,
    setQuery,
    filter,
    setFilter,
    clear,
    create,
  };
}
