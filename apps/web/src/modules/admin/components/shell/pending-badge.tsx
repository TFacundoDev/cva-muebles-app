/**
 * Number of photos awaiting moderation. The ring keeps it distinct on dark backgrounds.
 * It is positioned so the screen reader text stays inside it instead of
 * stretching the page.
 *
 * @returns Count pill, or nothing when there is nothing pending.
 */
export function PendingBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="relative rounded-full bg-acc px-2 py-0.5 text-[12px] font-semibold leading-tight text-white tabular-nums ring-1 ring-white/70">
      {count}
      <span className="sr-only"> pendientes</span>
    </span>
  );
}
