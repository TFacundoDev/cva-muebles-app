const PULSE = 'animate-pulse bg-tint motion-reduce:animate-none';

/**
 * Placeholders shaped like the home cards and the catalog list.
 *
 * @returns Pulsing blocks with an accessible loading message.
 */
export function CategorySkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Cargando categorías…</span>
      <div aria-hidden="true" className="flex flex-col gap-6">
        <div className="grid gap-4 rounded-2xl bg-oak p-4 pt-[72px] md:grid-cols-3 md:p-5 md:pt-[76px]">
          {[0, 1, 2].map((card) => (
            <span key={card} className="flex flex-col overflow-hidden rounded-xl bg-white">
              <span className={`aspect-[2/1] md:aspect-[4/3] ${PULSE}`} />
              <span className={`m-3 h-10 rounded-full ${PULSE}`} />
            </span>
          ))}
        </div>
        <div className="card divide-y divide-line">
          {[0, 1].map((row) => (
            <div key={row} className="flex items-center gap-3 p-4">
              <span className={`h-8 w-8 rounded-full ${PULSE}`} />
              <span className={`h-4 w-1/3 rounded-full ${PULSE}`} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
