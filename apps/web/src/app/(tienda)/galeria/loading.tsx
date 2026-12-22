const TILES = Array.from({ length: 8 }, (_, index) => index);

export default function GalleryLoading() {
  return (
    <div
      role="status"
      className="wrap flex flex-col gap-7 py-10 md:gap-8 md:py-12"
      aria-busy="true"
      aria-label="Cargando galería"
    >
      <div className="flex flex-col gap-3">
        <div className="h-4 w-28 animate-pulse rounded bg-tint" />
        <div className="h-10 w-72 max-w-full animate-pulse rounded-lg bg-tint" />
        <div className="h-5 w-96 max-w-full animate-pulse rounded bg-tint" />
      </div>
      <div className="flex flex-wrap gap-2">
        <div className="h-9 w-20 animate-pulse rounded-full bg-tint" />
        <div className="h-9 w-24 animate-pulse rounded-full bg-tint" />
        <div className="h-9 w-28 animate-pulse rounded-full bg-tint" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4">
        {TILES.map((tile) => (
          <div key={tile} className="flex flex-col gap-2.5">
            <div className="aspect-[4/3] w-full animate-pulse rounded-2xl bg-tint" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-tint" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-tint" />
          </div>
        ))}
      </div>
    </div>
  );
}
