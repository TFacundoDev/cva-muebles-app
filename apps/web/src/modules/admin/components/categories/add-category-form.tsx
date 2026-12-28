import type { FormEvent } from 'react';

/**
 * Creates a category from its name.
 *
 * @returns Inline form in a card.
 */
export function AddCategoryForm({
  name,
  onNameChange,
  onSubmit,
  className,
}: {
  name: string;
  onNameChange(name: string): void;
  onSubmit(event: FormEvent): void;
  className?: string;
}) {
  return (
    <form className={`card flex gap-2 p-3 ${className ?? ''}`} onSubmit={onSubmit}>
      <label htmlFor="nueva-categoria" className="sr-only">
        Nombre de la categoría nueva
      </label>
      <input
        id="nueva-categoria"
        value={name}
        maxLength={60}
        onChange={(event) => onNameChange(event.target.value)}
        placeholder="Nueva categoría"
        className="field min-w-0"
      />
      <button type="submit" className="btn btn-primary min-h-11 flex-none">
        Agregar
      </button>
    </form>
  );
}
