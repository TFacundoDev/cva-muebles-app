import type { ProductAdminSummaryDto } from '@cva/shared';
import { useId, useState } from 'react';
import { Icon } from '@/shared/ui/ui';
import {
  GAP_FILTERS,
  type GapFilter,
  type ProductFilters,
  SORT_ORDERS,
  type SortOrder,
  STATUS_FILTERS,
  type StatusFilter,
} from '../../utils/product-filters';
import { type FilterTile, FilterTiles } from '../filter-tiles';
import { WoodGrain } from '../shell/wood-grain';

const STATUS_TILES: Record<StatusFilter, Pick<FilterTile<StatusFilter>, 'label' | 'icon' | 'tone'>> = {
  todos: { label: 'Todos', icon: 'box', tone: 'walnut' },
  publicado: { label: 'Publicados', icon: 'store', tone: 'pine' },
  borrador: { label: 'Borradores', icon: 'edit', tone: 'honey' },
  oculto: { label: 'Ocultos', icon: 'eye-off', tone: 'river' },
};

const GAP_LABELS: Record<GapFilter, string> = {
  todo: 'Todo',
  'sin-foto': 'Sin foto',
  'sin-modelo': 'Sin modelo 3D',
  'con-error': 'Modelo 3D con error',
  'con-modelo': 'Con modelo 3D',
};

const SORT_LABELS: Record<SortOrder, string> = {
  cambios: 'Últimos cambios',
  nombre: 'Nombre A-Z',
  categoria: 'Categoría',
};

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange(value: string): void;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-[13px] font-semibold text-white">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="field cursor-pointer text-ink"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * Status blocks, then a wooden bar with the search and the category, gap and sort selects. On
 * phones the selects stay behind a "Filtros" button.
 *
 * @returns Filter controls of the product list.
 */
export function ProductToolbar({
  filters,
  counts,
  categories,
  onChange,
}: {
  filters: ProductFilters;
  counts: Record<StatusFilter, number>;
  categories: ProductAdminSummaryDto['category'][];
  onChange(changes: Partial<ProductFilters>): void;
}) {
  const [open, setOpen] = useState(false);
  const searchId = useId();
  const panelId = useId();
  const activeSelects = [filters.categoria !== '', filters.falta !== 'todo', filters.orden !== 'cambios'].filter(
    Boolean,
  ).length;

  return (
    <>
      <FilterTiles
        label="Estado"
        options={STATUS_FILTERS.map((value) => ({ value, count: counts[value], ...STATUS_TILES[value] }))}
        value={filters.estado}
        onChange={(estado) => onChange({ estado })}
      />
      <div className="relative grid grid-cols-[minmax(0,1fr)_auto] gap-3 overflow-hidden rounded-2xl bg-oak p-3 md:grid-cols-1 md:p-4 xl:grid-cols-[minmax(0,1fr)_600px] xl:items-end [&_:focus-visible]:outline-tint">
        <WoodGrain horizontal className="opacity-[0.12]" />
        <search className="relative block">
          <label htmlFor={searchId} className="sr-only">
            Buscar producto
          </label>
          <Icon
            name="search"
            size={18}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            id={searchId}
            type="search"
            value={filters.q}
            onChange={(event) => onChange({ q: event.target.value })}
            placeholder="Buscar producto…"
            autoComplete="off"
            className="field !rounded-full !pl-11 !pr-12 [&::-webkit-search-cancel-button]:hidden"
          />
          {filters.q && (
            <button
              type="button"
              aria-label="Limpiar búsqueda"
              onClick={() => onChange({ q: '' })}
              className="absolute right-0 top-0 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-muted hover:text-ink"
            >
              <Icon name="x" size={16} />
            </button>
          )}
        </search>

        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
          className="btn relative min-h-11 !px-3.5 border-white/40 bg-white/10 text-white md:hidden"
        >
          <Icon name="filter" size={17} />
          Filtros
          {activeSelects > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[12px] text-ink">
              {activeSelects}
            </span>
          )}
        </button>

        <div
          id={panelId}
          className={`${open ? 'grid' : 'hidden'} relative col-span-full grid-cols-1 gap-3 md:grid md:grid-cols-3 xl:col-span-1`}
        >
          <FilterSelect
            label="Categoría"
            value={filters.categoria}
            options={[
              { value: '', label: 'Todas' },
              ...categories.map((category) => ({ value: category.slug, label: category.name })),
            ]}
            onChange={(categoria) => onChange({ categoria })}
          />
          <FilterSelect
            label="Modelo y fotos"
            value={filters.falta}
            options={GAP_FILTERS.map((value) => ({ value, label: GAP_LABELS[value] }))}
            onChange={(falta) => onChange({ falta: falta as GapFilter })}
          />
          <FilterSelect
            label="Orden"
            value={filters.orden}
            options={SORT_ORDERS.map((value) => ({ value, label: SORT_LABELS[value] }))}
            onChange={(orden) => onChange({ orden: orden as SortOrder })}
          />
        </div>
      </div>
    </>
  );
}
