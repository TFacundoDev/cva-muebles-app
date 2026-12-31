const PULSE = 'animate-pulse bg-tint motion-reduce:animate-none';

/**
 * Placeholder rows shaped like the user list.
 *
 * @returns Pulsing rows with an accessible loading message.
 */
export function UserSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Cargando usuarios…</span>
      <div aria-hidden="true" className="card divide-y divide-line overflow-hidden">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="flex">
            <span className="h-[86px] w-[64px] flex-none bg-tint md:w-[84px]" />
            <div className="flex flex-1 items-center gap-3 px-3 py-3 md:gap-4 md:px-5">
              <span className={`h-11 w-11 flex-none rounded-full ${PULSE}`} />
              <span className="flex flex-1 flex-col gap-2">
                <span className={`h-4 w-1/3 rounded-full ${PULSE}`} />
                <span className={`h-3 w-1/2 rounded-full ${PULSE}`} />
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
