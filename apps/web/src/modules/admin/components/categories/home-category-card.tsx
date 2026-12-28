import Image from 'next/image';
import { Icon } from '@/shared/ui/ui';
import { IconButton, RenameButton, RenameForm } from './category-controls';
import type { CategoryItemProps } from './category-item';
import { FurnitureLink } from './furniture-link';

/**
 * Category as the large card customers see on the home page, with its actions below.
 * The arrows point along the row on wide screens and up or down on phones.
 *
 * @returns List item.
 */
export function HomeCategoryCard({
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
  const cover = furniture?.storeCover;
  return (
    <li className="flex min-w-0 flex-col overflow-hidden rounded-xl bg-white shadow-[0_10px_24px_rgba(31,27,24,0.35)]">
      <div className="relative aspect-[2/1] overflow-hidden bg-tint md:aspect-[4/3]">
        {cover ? (
          <Image src={cover} alt="" fill unoptimized className="object-cover" />
        ) : (
          <span className="flex h-full items-center justify-center text-oak">
            <Icon name="cube" size={38} />
          </span>
        )}
        <span
          aria-hidden="true"
          className="absolute top-2.5 left-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white font-serif text-[17px] font-semibold text-ink tabular-nums shadow"
        >
          {index + 1}
        </span>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/85 via-ink/35 to-transparent px-3.5 pt-12 pb-3 text-[#faf8f5]">
          <h3 className="line-clamp-2 text-[21px] [overflow-wrap:anywhere]">{category.name}</h3>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        {draft !== null && (
          <RenameForm draft={draft} onDraftChange={onDraftChange} onSave={onSave} onCancel={onCancel} />
        )}
        {draft === null && furniture && <FurnitureLink slug={category.slug} count={furniture.count} />}
        <div className={`mt-auto flex justify-between gap-1 ${draft === null ? '' : 'hidden'}`}>
          <div className="flex gap-1">
            <IconButton
              icon="down"
              iconClass="rotate-180 md:rotate-90"
              label={`Mover ${category.name} antes`}
              move={`${category.id}:antes`}
              disabled={moving || index === 0}
              onClick={() => onMove(index - 1)}
            />
            <IconButton
              icon="down"
              iconClass="md:-rotate-90"
              label={`Mover ${category.name} después`}
              move={`${category.id}:despues`}
              disabled={moving || index === total - 1}
              onClick={() => onMove(index + 1)}
            />
          </div>
          <div className="flex gap-1">
            <RenameButton label={`Renombrar ${category.name}`} editing={draft !== null} onClick={onEdit} />
            <IconButton icon="trash" label={`Borrar ${category.name}`} onClick={onRemove} />
          </div>
        </div>
      </div>
    </li>
  );
}
