import { USER_ROW } from './user-columns';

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
      <div aria-hidden="true" className="card divide-y divide-line">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className={USER_ROW}>
            <span className={`row-span-2 h-11 w-11 rounded-full md:row-span-1 ${PULSE}`} />
            <span className={`h-4 w-2/3 rounded-full ${PULSE}`} />
            <span className={`mt-1 h-3 w-1/2 rounded-full md:mt-0 ${PULSE}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
