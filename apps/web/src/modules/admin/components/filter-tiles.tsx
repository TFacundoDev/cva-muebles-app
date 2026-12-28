import { Icon, type IconName } from '@/shared/ui/ui';

const TONES = {
  walnut: 'bg-walnut',
  oak: 'bg-oak',
  brick: 'bg-acc',
  pine: 'bg-pine',
  honey: 'bg-honey-ink',
  river: 'bg-river',
} as const;

/** One choice of a {@link FilterTiles} group. */
export interface FilterTile<T extends string> {
  value: T;
  label: string;
  icon: IconName;
  tone: keyof typeof TONES;
  /** Matching items, or `null` while unknown. */
  count: number | null;
}

/**
 * Single-choice filter as solid wood-toned blocks, like the dashboard numbers. Toggle
 * buttons in a labelled group; the active one is outlined and checked.
 *
 * @returns Three blocks in a row, or four that pair up on phones.
 */
export function FilterTiles<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: FilterTile<T>[];
  value: T;
  onChange(value: T): void;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset cannot be a grid in every browser.
    <div
      role="group"
      aria-label={label}
      className={`grid gap-3 ${options.length === 3 ? 'grid-cols-3' : 'grid-cols-2 md:grid-cols-4'}`}
    >
      {options.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`relative flex min-h-[84px] min-w-0 cursor-pointer flex-col-reverse justify-between gap-2 overflow-hidden rounded-2xl p-3.5 text-left text-white outline-offset-2 transition hover:brightness-110 focus-visible:outline-[3px] focus-visible:outline-ink md:min-h-[100px] md:p-4 ${TONES[option.tone]} ${active ? 'outline-2 outline-ink' : ''}`}
          >
            <span className="relative text-[14px] leading-tight font-semibold sm:text-[15px]">{option.label}</span>
            <span className="relative font-serif text-[32px] leading-none font-semibold tabular-nums md:text-[40px]">
              {option.count ?? '—'}
            </span>
            <Icon name={option.icon} size={84} className="pointer-events-none absolute -right-4 -bottom-4 opacity-20" />
            {active && (
              <span className="absolute top-3 right-3 flex h-6 w-6 items-center justify-center rounded-full bg-white text-ink">
                <Icon name="check" size={14} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
