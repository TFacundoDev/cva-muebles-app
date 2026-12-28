'use client';

import { useState } from 'react';
import { Icon, Notice } from '@/shared/ui/ui';
import { type FilterTile, FilterTiles } from '../components/filter-tiles';
import { UserDialog } from '../components/users/user-dialog';
import { UserRow } from '../components/users/user-row';
import { UserSkeleton } from '../components/users/user-skeleton';
import { useAdminUsers } from '../hooks/use-admin-users';
import type { UserFilter } from '../utils/user-list';

const FILTERS: Omit<FilterTile<UserFilter>, 'count'>[] = [
  { value: 'todos', label: 'Todos', icon: 'users', tone: 'walnut' },
  { value: 'con-fotos', label: 'Con fotos', icon: 'camera', tone: 'brick' },
  { value: 'sin-entrar', label: 'Sin entrar', icon: 'clock', tone: 'river' },
  { value: 'duenos', label: 'Dueños', icon: 'store', tone: 'oak' },
];

/**
 * Registered accounts with search, filters, and a button to add one.
 *
 * @returns Search field, filter blocks, and user list, newest first.
 */
export function AdminUsersView() {
  const { loading, error, loaded, total, visible, counts, query, setQuery, filter, setFilter, clear, create } =
    useAdminUsers();
  const [adding, setAdding] = useState(false);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-4">
        <h1 className="min-w-0 text-[34px] md:mr-auto md:text-[40px]">Usuarios</h1>
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="btn btn-primary min-h-11 flex-none md:order-last"
        >
          <span>
            Nuevo <span className="max-[420px]:sr-only">usuario</span>
          </span>
        </button>
        <div className="relative w-full md:w-[300px]">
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
      </div>
      {error && <Notice kind="error">{error}</Notice>}

      <FilterTiles<UserFilter>
        label="Filtrar usuarios"
        options={FILTERS.map((option) => ({ ...option, count: counts?.[option.value] ?? null }))}
        value={filter}
        onChange={setFilter}
      />

      {loading ? (
        <UserSkeleton />
      ) : (
        loaded && (
          <>
            <p role="status" className="sr-only">
              {visible.length === 1 ? '1 usuario' : `${visible.length} usuarios`}
            </p>
            {visible.length > 0 ? (
              <ul aria-label="Usuarios" className="card overflow-hidden">
                {visible.map((user) => (
                  <UserRow key={user.id} user={user} />
                ))}
              </ul>
            ) : (
              <div className="card flex flex-col items-center gap-3 px-5 py-10 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-clay-soft text-acc-dark">
                  <Icon name={total === 0 ? 'users' : 'search'} size={28} />
                </span>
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

      {adding && <UserDialog user={null} onSubmit={create} onClose={() => setAdding(false)} />}
    </>
  );
}
