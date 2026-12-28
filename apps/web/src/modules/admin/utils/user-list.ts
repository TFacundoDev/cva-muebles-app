import type { UserAdminDto } from '@cva/shared';
import { normalizeText } from './product-filters';

export type UserFilter = 'todos' | 'con-fotos' | 'duenos';

const PREDICATES: Record<UserFilter, (user: UserAdminDto) => boolean> = {
  todos: () => true,
  'con-fotos': (user) => user.galleryPosts > 0,
  duenos: (user) => user.role === 'owner',
};

function search(users: UserAdminDto[], query: string): UserAdminDto[] {
  const needle = normalizeText(query);
  if (!needle) return users;
  return users.filter(
    (user) => normalizeText(user.displayName).includes(needle) || normalizeText(user.email).includes(needle),
  );
}

/**
 * Picks the users matching the search and the filter, newest first.
 *
 * @param users - Registered accounts.
 * @param query - Text searched in names and emails, ignoring case and accents.
 * @param filter - Active filter.
 * @returns New sorted array.
 */
export function selectUsers(users: UserAdminDto[], query: string, filter: UserFilter): UserAdminDto[] {
  return search(users, query)
    .filter(PREDICATES[filter])
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Counts how many users each filter would show for the current search. */
export function countUsers(users: UserAdminDto[], query: string): Record<UserFilter, number> {
  const matching = search(users, query);
  return {
    todos: matching.length,
    'con-fotos': matching.filter(PREDICATES['con-fotos']).length,
    duenos: matching.filter(PREDICATES.duenos).length,
  };
}

/** Month and year an account was created, such as "Desde marzo de 2026". */
export function memberSince(createdAt: string): string {
  return `Desde ${new Date(createdAt).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' })}`;
}
