import { HOME_CATEGORY_LIMIT } from '@/modules/store/constants/home';
import { Icon } from '@/shared/ui/ui';
import { IconButton, RenameButton, RenameForm } from './category-controls';
import { CategoryCovers } from './category-covers';
import type { CategoryItemProps } from './category-item';
import { FurnitureLink } from './furniture-link';

/**
 * Category outside the home page: position, covers, name, furniture count and actions,
 * including the shortcut that puts it on the home page.
 *
 * @returns List item.
 */
export function CategoryRow({
  category,
  index,
  total,
  furniture,
  draft,
  moving,
  onMove,
  onEdit,
  onDraftChange,
  onSave,
  onCancel,
  onRemove,
}: CategoryItemProps) {
  const editing = draft !== null;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-3 border-t border-line p-3 first:border-t-0 @min-[620px]:gap-x-4 @min-[620px]:px-4">
      {editing && <RenameForm draft={draft} onDraftChange={onDraftChange} onSave={onSave} onCancel={onCancel} />}
      <div className={editing ? 'hidden' : 'contents'}>
        <span
          aria-hidden="true"
          className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-tint font-serif text-[17px] font-semibold text-oak tabular-nums"
        >
          {index + 1}
        </span>
        <div className="flex min-w-[110px] flex-1 flex-col items-start gap-0.5">
          <h3 className="max-w-full text-[19px] [overflow-wrap:anywhere]">{category.name}</h3>
          {furniture && <FurnitureLink slug={category.slug} count={furniture.count} />}
        </div>
        <CategoryCovers covers={furniture?.covers ?? []} />
        <div className="flex w-full items-center gap-1 @min-[620px]:w-auto">
          <button
            type="button"
            aria-label={`Poner ${category.name} en la portada`}
            aria-disabled={moving}
            data-move={`${category.id}:portada`}
            onClick={() => {
              if (!moving) onMove(HOME_CATEGORY_LIMIT - 1);
            }}
            className="mr-auto flex h-10 flex-none cursor-pointer items-center gap-1.5 rounded-full bg-oak px-3.5 text-[14px] font-semibold text-white transition-colors hover:bg-walnut aria-disabled:cursor-default aria-disabled:opacity-50 @min-[620px]:mr-1"
          >
            <Icon name="home" size={16} />A la portada
          </button>
          <IconButton
            icon="down"
            iconClass="rotate-180"
            label={`Mover ${category.name} antes`}
            move={`${category.id}:antes`}
            disabled={moving}
            onClick={() => onMove(index - 1)}
          />
          <IconButton
            icon="down"
            label={`Mover ${category.name} después`}
            move={`${category.id}:despues`}
            disabled={moving || index === total - 1}
            onClick={() => onMove(index + 1)}
          />
          <RenameButton label={`Renombrar ${category.name}`} editing={editing} onClick={onEdit} />
          <IconButton icon="trash" label={`Borrar ${category.name}`} onClick={onRemove} />
        </div>
      </div>
    </li>
  );
}
