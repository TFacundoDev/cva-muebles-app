import type { CategoryDto } from '@cva/shared';
import { useLayoutEffect, useRef } from 'react';
import type { useAdminCategories } from '../../hooks/use-admin-categories';
import { CategoryRow } from './category-row';

/**
 * Categories in store order.
 *
 * @returns Ordered list in one card, or the empty state.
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
  const pressed = useRef<HTMLButtonElement | null>(null);
  const order = categories.map((category) => category.id).join();

  // Reordering moves DOM nodes, which drops focus: give it back to the pressed button.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the order changes.
  useLayoutEffect(() => {
    if (document.activeElement === document.body) pressed.current?.focus();
    pressed.current = null;
  }, [order]);

  if (categories.length === 0) return <p className="card p-6 text-muted">Todavía no hay categorías.</p>;

  return (
    <ol className="card @container overflow-hidden">
      {categories.map((category, index) => (
        <CategoryRow
          key={category.id}
          category={category}
          index={index}
          total={categories.length}
          furniture={furniture && (furniture.get(category.id) ?? { count: 0, covers: [] })}
          draft={editing?.id === category.id ? editing.name : null}
          moving={moving}
          onMove={(button, step) => {
            pressed.current = button;
            void move(index, step);
          }}
          onEdit={() => setEditing({ id: category.id, name: category.name })}
          onDraftChange={(name) => setEditing({ id: category.id, name })}
          onSave={(event) => void rename(event)}
          onCancel={() => setEditing(null)}
          onRemove={() => requestRemove(category)}
        />
      ))}
    </ol>
  );
}
