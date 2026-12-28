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
      <div aria-hidden="true" className="flex flex-col gap-5">
        {['bg-oak', 'bg-pine', 'bg-acc-dark'].map((tone) => (
          <div
            key={tone}
            className="card grid overflow-hidden lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_380px]"
          >
            <div className="flex flex-col gap-4 p-4 md:p-6">
              <div className="flex items-center gap-3">
                <span className={`h-10 w-10 rounded-xl ${tone}`} />
                <span className={`h-5 w-32 rounded-full ${PULSE}`} />
              </div>
              <span className={`h-11 rounded-xl ${PULSE}`} />
              <span className={`h-11 rounded-xl ${PULSE}`} />
            </div>
            <span className={`min-h-44 ${tone}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
