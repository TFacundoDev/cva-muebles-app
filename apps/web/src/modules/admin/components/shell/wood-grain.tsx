/**
 * Decorative wood grain for dark panel surfaces. The parent must be positioned and
 * clip its overflow; content above the grain needs its own stacking (`relative`).
 *
 * @returns Faint grain lines filling the parent.
 */
export function WoodGrain({
  className = 'opacity-[0.06]',
  horizontal = false,
}: {
  className?: string;
  /** Grain running sideways, for wide and low surfaces. */
  horizontal?: boolean;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox={horizontal ? '0 0 1000 120' : '0 0 248 800'}
      preserveAspectRatio="none"
      fill="none"
      stroke="#fff"
      strokeWidth={1}
      className={`pointer-events-none absolute inset-0 h-full w-full [&_path]:[vector-effect:non-scaling-stroke] ${className}`}
    >
      {horizontal ? (
        <path d="M0 14c160-10 300 22 480 12s340-22 520 2M0 34c180 10 320 26 500 14s330-26 500-6M0 62c150 14 300-14 470 0s360 22 530 4M0 88c200-16 330 12 520 6s310-22 480-8M0 108c170 8 330-10 500-2s350 12 500-2" />
      ) : (
        <>
          <path d="M34 0C10 130 62 230 38 370S8 640 40 800" />
          <path d="M62 0C40 140 96 240 68 390S36 650 74 800" />
          <path d="M150 0c26 110-30 210-4 330s52 190 14 300-6 120-2 170" />
          <path d="M205 0c-30 170 34 250 8 420s10 250-6 380" />
          <path d="M232 0c-14 150 22 300 2 450s14 260 4 350" />
        </>
      )}
    </svg>
  );
}
