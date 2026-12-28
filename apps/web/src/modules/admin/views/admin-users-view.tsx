'use client';

import { Icon, Notice } from '@/shared/ui/ui';
import { StatusChips } from '../components/status-chips';
import { UserRow } from '../components/users/user-row';
import { UserSkeleton } from '../components/users/user-skeleton';
import { useAdminUsers } from '../hooks/use-admin-users';
import type { UserFilter } from '../utils/user-list';

const FILTERS: [UserFilter, string][] = [
  ['todos', 'Todos'],
  ['con-fotos', 'Con fotos'],
  ['duenos', 'Dueños'],
];

/**
 * Registered accounts, read-only, with search and filters.
 *
 * @returns Search field, filter chips, and user list.
 */
export function AdminUsersView() {
  const { loading, error, loaded, total, visible, counts, query, setQuery, filter, setFilter, clear } = useAdminUsers();

  return (
    <>
      <h1 className="text-[34px] md:text-[40px]">Usuarios</h1>
      {error && <Notice kind="error">{error}</Notice>}

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative md:w-[320px]">
          <Icon
            name="search"
            size={18}
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            aria-label="Buscar por nombre o email"
            placeholder="Nombre o email"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="field !rounded-full !pl-10"
          />
        </div>
        <StatusChips<UserFilter>
          label="Filtrar usuarios"
          options={FILTERS.map(([value, label]) => ({ value, label, count: counts?.[value] ?? null }))}
          value={filter}
          onChange={setFilter}
        />
      </div>

      {loading ? (
        <UserSkeleton />
      ) : (
        loaded && (
          <>
            <p role="status" className="sr-only">
              {visible.length === 1 ? '1 usuario' : `${visible.length} usuarios`}
            </p>
            {visible.length > 0 ? (
              <ul aria-label="Usuarios" className="card divide-y divide-line">
                {visible.map((user) => (
                  <UserRow key={user.id} user={user} />
                ))}
              </ul>
            ) : (
              <div className="card flex flex-col items-center gap-3 px-5 py-10 text-center">
                <Icon name="users" size={28} className="text-oak" />
                <p className="text-muted">{total === 0 ? 'Todavía no entró nadie.' : 'No hay coincidencias.'}</p>
                {total > 0 && (
                  <button type="button" onClick={clear} className="btn btn-outline min-h-11">
                    Limpiar búsqueda
                  </button>
                )}
              </div>
            )}
          </>
        )
      )}
    </>
  );
}
