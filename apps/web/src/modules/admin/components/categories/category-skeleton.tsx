const PULSE = 'animate-pulse rounded-full bg-tint motion-reduce:animate-none';

/**
 * Placeholder rows shaped like the category list.
 *
 * @returns Pulsing rows with an accessible loading message.
 */
export function CategorySkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Cargando categorías…</span>
      <div aria-hidden="true" className="card divide-y divide-line">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="flex items-center gap-3 p-3">
            <span className="order-last h-14 w-[180px] flex-none animate-pulse rounded-lg bg-tint motion-reduce:animate-none" />
            <span className="flex flex-1 flex-col gap-2">
              <span className={`h-3.5 w-2/3 max-w-[200px] ${PULSE}`} />
              <span className={`h-3 w-1/3 max-w-[90px] ${PULSE}`} />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
