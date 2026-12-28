const PULSE = 'animate-pulse bg-tint motion-reduce:animate-none';

/**
 * Placeholder cards shaped like the settings form.
 *
 * @returns Pulsing cards with an accessible loading message.
 */
export function SettingsSkeleton() {
  return (
    <div role="status" className="w-full">
      <span className="sr-only">Cargando ajustes…</span>
      <div aria-hidden="true" className="flex flex-col gap-4">
        {[0, 1, 2].map((card) => (
          <div key={card} className="card flex flex-col gap-4 p-4 md:p-5">
            <span className={`h-5 w-32 rounded-full ${PULSE}`} />
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
              <div className="flex flex-col gap-4">
                <span className={`h-11 rounded-xl ${PULSE}`} />
                <span className={`h-11 rounded-xl ${PULSE}`} />
              </div>
              <span className={`min-h-24 rounded-xl ${PULSE}`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
