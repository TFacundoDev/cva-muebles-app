/** One choice of a {@link StatusChips} row. */
export interface StatusChip<T extends string> {
  value: T;
  label: string;
  /** Matching items, or `null` while unknown. */
  count: number | null;
}

/**
 * Single-choice row of filter chips, each with its total. Toggle buttons in a
 * labelled group; on phones the row swipes to the screen edge without a scrollbar.
 *
 * @returns Chip row.
 */
export function StatusChips<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: StatusChip<T>[];
  value: T;
  onChange(value: T): void;
  className?: string;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset cannot be a scrolling flex row in every browser.
    <div role="group" aria-label={label} className={`hscroll -mx-4 px-4 py-1 md:mx-0 md:px-0 ${className ?? ''}`}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`pill ${value === option.value ? 'pill-active' : ''}`}
        >
          {option.label}
          {option.count !== null && <span className="font-medium tabular-nums opacity-75">{option.count}</span>}
        </button>
      ))}
    </div>
  );
}
