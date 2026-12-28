import type { UserAdminDto } from '@cva/shared';
import { normalizeText } from './product-filters';

export type UserFilter = 'todos' | 'con-fotos' | 'sin-entrar' | 'duenos';

const PREDICATES: Record<UserFilter, (user: UserAdminDto) => boolean> = {
  todos: () => true,
  'con-fotos': (user) => user.galleryPosts > 0,
  'sin-entrar': (user) => user.pending,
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
  const count = (filter: UserFilter) => matching.filter(PREDICATES[filter]).length;
  return {
    todos: matching.length,
    'con-fotos': count('con-fotos'),
    'sin-entrar': count('sin-entrar'),
    duenos: count('duenos'),
  };
}

/** Name to show for a user, who may have left it blank. */
export function userName(user: Pick<UserAdminDto, 'displayName'>): string {
  return user.displayName.trim() || 'Sin nombre';
}

/** Full date in words, such as "15 de marzo de 2026". */
export function longDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Sign-up date in a sentence, or since when a user who has not signed in is on the list. */
export function signUpText({ createdAt, pending }: Pick<UserAdminDto, 'createdAt' | 'pending'>): string {
  return `${pending ? 'Agregado' : 'Registrado'} el ${longDate(createdAt)}`;
}

/** Day, month, and year for a calendar leaf, such as `15`, `mar` and `2026`. */
export function calendarLeaf(createdAt: string): { day: string; month: string; year: string } {
  const date = new Date(createdAt);
  return {
    day: String(date.getDate()),
    month: date.toLocaleDateString('es-AR', { month: 'short' }).replace('.', ''),
    year: String(date.getFullYear()),
  };
}

/**
 * Picks a stable color slot for a person, so the same person always looks the same.
 *
 * @param key - Text that identifies the person, such as the email.
 * @param slots - How many colors there are.
 */
export function colorSlot(key: string, slots: number): number {
  let hash = 2_166_136_261;
  for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 16_777_619);
  // The high bits are the best mixed ones: similar emails still get different colors.
  return (hash >>> 16) % slots;
}
