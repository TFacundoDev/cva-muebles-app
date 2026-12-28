'use client';

import type { UserAdminDto } from '@cva/shared';
import { useState } from 'react';
import { useApiData } from '@/shared/auth/auth-context';
import { ADMIN_PATHS } from '../services/admin.client';
import { countUsers, selectUsers, type UserFilter } from '../utils/user-list';

/**
 * Loads the registered accounts and narrows them by search and filter.
 *
 * @returns Query state, search and filter bindings, visible users, and counts per filter.
 */
export function useAdminUsers() {
  const users = useApiData<UserAdminDto[]>(ADMIN_PATHS.users);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<UserFilter>('todos');
  const all = users.data ?? [];

  function clear() {
    setQuery('');
    setFilter('todos');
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
  };
}
