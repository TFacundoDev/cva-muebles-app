import type { CategoryDto } from '@cva/shared';
import { useLayoutEffect, useRef } from 'react';
import { HOME_CATEGORY_LIMIT } from '@/modules/store/constants/home';
import { Icon } from '@/shared/ui/ui';
import type { useAdminCategories } from '../../hooks/use-admin-categories';
import { WoodGrain } from '../shell/wood-grain';
import { CatalogMenuPreview } from './catalog-menu-preview';
import type { CategoryItemProps } from './category-item';
import { CategoryRow } from './category-row';
import { HomeCategoryCard } from './home-category-card';

/**
 * Categories where customers find them: the first ones as the home page cards, the rest
 * as a list beside the catalog menu.
 *
 * @returns Home and catalog sections, or the empty state.
 */
export function CategoryList({
  categories,
  furniture,
  editing,
  setEditing,
  rename,
  move,
  moving,
  requestRemove,
}: Pick<
  ReturnType<typeof useAdminCategories>,
  'furniture' | 'editing' | 'setEditing' | 'rename' | 'move' | 'moving' | 'requestRemove'
> & { categories: CategoryDto[] }) {
  const root = useRef<HTMLDivElement>(null);
  const moved = useRef<{ id: string; key: string } | null>(null);
  const order = categories.map((category) => category.id).join();

  // Reordering moves or rebuilds the pressed button, which drops focus: give it back.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the order changes.
  useLayoutEffect(() => {
    const last = moved.current;
    moved.current = null;
    if (!last || document.activeElement !== document.body) return;
    const buttons = [...(root.current?.querySelectorAll<HTMLElement>('[data-move]') ?? [])];
    const same = buttons.find((button) => button.dataset.move === last.key);
    (same ?? buttons.find((button) => button.dataset.move?.startsWith(`${last.id}:`)))?.focus();
  }, [order]);

  if (categories.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-3 px-5 py-10 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-clay-soft text-acc-dark">
          <Icon name="grid" size={28} />
        </span>
        <p className="text-muted">Todavía no hay categorías.</p>
      </div>
    );
  }

  const item = (category: CategoryDto, index: number): CategoryItemProps => ({
    category,
    index,
    total: categories.length,
    furniture: furniture && (furniture.get(category.id) ?? { count: 0, covers: [], storeCover: null }),
    draft: editing?.id === category.id ? editing.name : null,
    moving,
    onMove: (target) => {
      const key = (document.activeElement as HTMLElement | null)?.dataset.move ?? `${category.id}:antes`;
      moved.current = { id: category.id, key };
      void move(index, target);
    },
    onEdit: () => setEditing({ id: category.id, name: category.name }),
    onDraftChange: (name) => setEditing({ id: category.id, name }),
    onSave: (event) => void rename(event),
    onCancel: () => setEditing(null),
    onRemove: () => requestRemove(category),
  });
  const rest = categories.slice(HOME_CATEGORY_LIMIT);

  return (
    <div ref={root} className="flex flex-col gap-6">
      <section className="relative overflow-hidden rounded-2xl bg-oak p-4 text-white md:p-5">
        <WoodGrain horizontal className="opacity-[0.12]" />
        <div className="relative flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-white/15">
              <Icon name="home" size={20} />
            </span>
            <h2 className="min-w-0 flex-1 text-[21px]">En la portada</h2>
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-11 flex-none items-center text-[14px] font-semibold underline focus-visible:outline-tint"
            >
              Ver la tienda
            </a>
          </div>
          <ol className="grid gap-4 text-ink md:grid-cols-3">
            {categories.slice(0, HOME_CATEGORY_LIMIT).map((category, index) => (
              <HomeCategoryCard key={category.id} {...item(category, index)} />
            ))}
          </ol>
        </div>
      </section>

      <section className="card grid overflow-hidden lg:grid-cols-[minmax(0,1fr)_240px] xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="flex min-w-0 flex-col">
          <div className="flex items-center gap-3 border-b border-line p-4">
            <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-pine text-white">
              <Icon name="menu" size={20} />
            </span>
            <h2 className="min-w-0 text-[21px]">Solo en el catálogo</h2>
          </div>
          {rest.length > 0 ? (
            <ol start={HOME_CATEGORY_LIMIT + 1} className="@container">
              {rest.map((category, index) => (
                <CategoryRow key={category.id} {...item(category, index + HOME_CATEGORY_LIMIT)} />
              ))}
            </ol>
          ) : (
            <p className="p-4 text-[15px] text-muted">Por ahora, todas entran en la portada.</p>
          )}
        </div>
        <CatalogMenuPreview names={categories.map((category) => category.name)} />
      </section>
    </div>
  );
}
