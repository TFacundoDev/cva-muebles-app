import { calendarLeaf } from '../../utils/user-list';

/**
 * Tear-off calendar leaf with a full date. Decorative: write the date nearby as text.
 *
 * @returns Small leaf with month, day, and year.
 */
export function CalendarLeaf({ date }: { date: string }) {
  const { day, month, year } = calendarLeaf(date);
  return (
    <span
      aria-hidden="true"
      className="flex w-12 flex-none flex-col overflow-hidden rounded-lg border border-oak/30 bg-white text-center text-ink shadow-sm"
    >
      <span className="bg-oak py-0.5 text-[12px] leading-tight font-semibold text-white first-letter:uppercase">
        {month}
      </span>
      <span className="pt-1 font-serif text-[20px] leading-none font-semibold tabular-nums">{day}</span>
      <span className="pb-1 text-[12px] leading-tight text-muted tabular-nums">{year}</span>
    </span>
  );
}
