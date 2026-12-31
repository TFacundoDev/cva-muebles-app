import { GALLERY_GRID } from './gallery-grid';

const PULSE = 'animate-pulse bg-tint motion-reduce:animate-none';

/**
 * Placeholder cards shaped like the photo grid.
 *
 * @returns Pulsing cards with an accessible loading message.
 */
export function GallerySkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Cargando fotos…</span>
      <div aria-hidden="true" className={GALLERY_GRID}>
        {[0, 1, 2].map((card) => (
          <div key={card} className="card overflow-hidden">
            <div className="bg-oak p-2.5">
              <div className={`aspect-square w-full ${PULSE}`} />
            </div>
            <div className="flex flex-col gap-2 p-3">
              <span className={`h-4 w-2/3 rounded-full ${PULSE}`} />
              <span className={`h-3 w-1/2 rounded-full ${PULSE}`} />
              <span className={`mt-1 h-11 rounded-full ${PULSE}`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
