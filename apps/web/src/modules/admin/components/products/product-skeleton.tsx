const BAR = 'rounded-full bg-tint';

/**
 * Placeholder rows shaped like the product list.
 *
 * @returns Pulsing rows with an accessible loading message; still for reduced motion.
 */
export function ProductSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Cargando productos…</span>
      <div aria-hidden="true" className="flex flex-col gap-3 md:card md:gap-0 md:divide-y md:divide-line">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="card flex items-center gap-3 p-3 md:rounded-none md:border-0 md:bg-transparent">
            <span className="h-16 w-16 flex-none animate-pulse rounded-xl bg-tint motion-reduce:animate-none" />
            <span className="flex flex-1 animate-pulse flex-col gap-2 motion-reduce:animate-none">
              <span className={`h-3.5 w-2/3 max-w-[240px] ${BAR}`} />
              <span className={`h-3 w-1/3 max-w-[120px] ${BAR}`} />
            </span>
            <span className={`hidden h-6 w-24 md:block ${BAR}`} />
            <span className={`hidden h-9 w-40 md:block ${BAR}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
