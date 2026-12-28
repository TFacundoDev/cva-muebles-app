import { type FormEvent, type Ref, useEffect, useRef } from 'react';
import { Icon, type IconName } from '@/shared/ui/ui';

/** `aria-disabled` keeps keyboard focus on a button that cannot act right now. */
export function IconButton({
  icon,
  label,
  onClick,
  disabled = false,
  iconClass = '',
  move,
  buttonRef,
}: {
  icon: IconName;
  label: string;
  onClick(): void;
  disabled?: boolean;
  iconClass?: string;
  /** Key that finds this button again after the list is reordered. */
  move?: string;
  buttonRef?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={label}
      title={label}
      aria-disabled={disabled}
      data-move={move}
      onClick={() => {
        if (!disabled) onClick();
      }}
      className="flex h-10 w-10 flex-none cursor-pointer items-center justify-center rounded-full bg-tint text-oak transition-colors hover:bg-oak hover:text-white aria-disabled:cursor-default aria-disabled:opacity-35 aria-disabled:hover:bg-tint aria-disabled:hover:text-oak"
    >
      <Icon name={icon} size={18} className={iconClass} />
    </button>
  );
}

/** Rename button that takes focus back when its form closes. */
export function RenameButton({ label, editing, onClick }: { label: string; editing: boolean; onClick(): void }) {
  const button = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);

  useEffect(() => {
    // Focus falls to the body when the form unmounts; another category's input keeps it.
    if (wasEditing.current && !editing && document.activeElement === document.body) button.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  if (editing) return null;
  return <IconButton icon="edit" label={label} buttonRef={button} onClick={onClick} />;
}

/**
 * Inline rename form. Escape cancels.
 *
 * @returns Name field with save and cancel buttons.
 */
export function RenameForm({
  draft,
  onDraftChange,
  onSave,
  onCancel,
}: {
  draft: string;
  onDraftChange(name: string): void;
  onSave(event: FormEvent): void;
  onCancel(): void;
}) {
  return (
    <form
      className="flex w-full flex-wrap justify-end gap-2"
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
        className="field basis-full @min-[620px]:flex-1 @min-[620px]:basis-0"
      />
      <button type="submit" className="btn btn-primary min-h-11 !px-4">
        Guardar
      </button>
      <button type="button" onClick={onCancel} className="btn btn-outline min-h-11 !px-4">
        Cancelar
      </button>
    </form>
  );
}
