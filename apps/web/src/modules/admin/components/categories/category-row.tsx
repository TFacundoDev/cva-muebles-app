import type { CategoryDto } from '@cva/shared';
import Link from 'next/link';
import { type FormEvent, useEffect, useRef } from 'react';
import { Icon, type IconName } from '@/shared/ui/ui';
import type { CategoryFurniture } from '../../utils/category-furniture';
import { productsHref } from '../../utils/product-filters';
import { CategoryCovers } from './category-covers';

/** `aria-disabled` keeps keyboard focus on a button that cannot act right now. */
function IconButton({
  icon,
  label,
  onClick,
  disabled = false,
  flip = false,
  buttonRef,
}: {
  icon: IconName;
  label: string;
  onClick(button: HTMLButtonElement): void;
  disabled?: boolean;
  flip?: boolean;
  buttonRef?: React.Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={label}
      title={label}
      aria-disabled={disabled}
      onClick={(event) => {
        if (!disabled) onClick(event.currentTarget);
      }}
      className="flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-full border border-line bg-white hover:border-ink aria-disabled:cursor-default aria-disabled:opacity-35 aria-disabled:hover:border-line"
    >
      <Icon name={icon} size={18} className={flip ? 'rotate-180' : ''} />
    </button>
  );
}

/** Actions and state of one category row. */
export interface CategoryRowProps {
  category: CategoryDto;
  index: number;
  total: number;
  /** `null` while the products are unavailable. */
  furniture: CategoryFurniture | null;
  /** Draft name while this row is being renamed, otherwise `null`. */
  draft: string | null;
  moving: boolean;
  onMove(button: HTMLButtonElement, step: -1 | 1): void;
  onEdit(): void;
  onDraftChange(name: string): void;
  onSave(event: FormEvent): void;
  onCancel(): void;
  onRemove(): void;
}

/**
 * One category: position, covers, name, furniture count and actions, or the inline rename form.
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
}: CategoryRowProps) {
  const editing = draft !== null;
  const renameButton = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);

  useEffect(() => {
    // Focus falls to the body when the form unmounts; another row's input keeps it.
    if (wasEditing.current && !editing && document.activeElement === document.body) renameButton.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  return (
    <li className="grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-t border-line p-3 first:border-t-0 @min-[560px]:grid-cols-[24px_minmax(0,1fr)_auto_auto_auto] @min-[560px]:gap-x-4 @min-[560px]:px-4">
      {editing ? (
        <form
          className="col-span-full flex flex-wrap justify-end gap-2"
          onSubmit={onSave}
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            onCancel();
          }}
        >
          <input
            aria-label="Nombre de la categoría"
            // biome-ignore lint/a11y/noAutofocus: immediate focus when opening inline edit
            autoFocus
            value={draft}
            maxLength={60}
            onChange={(event) => onDraftChange(event.target.value)}
            className="field basis-full @min-[560px]:basis-0 @min-[560px]:flex-1"
          />
          <button type="submit" className="btn btn-primary min-h-11">
            Guardar
          </button>
          <button type="button" onClick={onCancel} className="btn btn-outline min-h-11">
            Cancelar
          </button>
        </form>
      ) : (
        <>
          <span aria-hidden="true" className="text-center font-serif text-[18px] text-muted tabular-nums">
            {index + 1}
          </span>
          <div className="flex min-w-0 flex-col items-start">
            <h2 className="max-w-full text-[19px] [overflow-wrap:anywhere]">{category.name}</h2>
            {furniture &&
              (furniture.count > 0 ? (
                <Link
                  href={productsHref({ categoria: category.slug })}
                  className="py-1 text-[14px] font-semibold text-acc underline"
                >
                  {furniture.count === 1 ? '1 mueble' : `${furniture.count} muebles`}
                </Link>
              ) : (
                <span className="py-1 text-[14px] text-muted">Sin muebles</span>
              ))}
          </div>
          <CategoryCovers
            covers={furniture?.covers ?? []}
            className="col-span-2 row-start-2 @min-[560px]:col-span-1 @min-[560px]:col-start-3 @min-[560px]:row-start-1"
          />
          <div className="col-start-3 row-start-1 flex gap-1 @min-[560px]:col-start-4">
            <IconButton
              icon="down"
              flip
              label={`Subir ${category.name}`}
              disabled={moving || index === 0}
              onClick={(button) => onMove(button, -1)}
            />
            <IconButton
              icon="down"
              label={`Bajar ${category.name}`}
              disabled={moving || index === total - 1}
              onClick={(button) => onMove(button, 1)}
            />
          </div>
          <div className="col-start-3 row-start-2 flex gap-1 @min-[560px]:col-start-5 @min-[560px]:row-start-1">
            <IconButton icon="edit" label={`Renombrar ${category.name}`} buttonRef={renameButton} onClick={onEdit} />
            <IconButton icon="trash" label={`Borrar ${category.name}`} onClick={onRemove} />
          </div>
        </>
      )}
    </li>
  );
}
