const CARDS = Array.from({ length: 6 }, (_, index) => index);

export default function CatalogLoading() {
  return (
    <div
      role="status"
      className="wrap flex flex-col gap-7 py-10 md:gap-8 md:py-12"
      aria-busy="true"
      aria-label="Cargando catálogo"
    >
      <div className="flex flex-col gap-3">
        <div className="h-4 w-24 animate-pulse rounded bg-tint" />
        <div className="h-10 w-64 max-w-full animate-pulse rounded-lg bg-tint" />
        <div className="h-5 w-96 max-w-full animate-pulse rounded bg-tint" />
      </div>
      <div className="flex flex-col gap-8 lg:flex-row">
        <div className="flex flex-wrap gap-2 lg:w-[220px] lg:flex-none lg:flex-col">
          <div className="h-9 w-28 animate-pulse rounded-full bg-tint lg:w-full" />
          <div className="h-9 w-24 animate-pulse rounded-full bg-tint lg:w-full" />
          <div className="h-9 w-32 animate-pulse rounded-full bg-tint lg:w-full" />
          <div className="h-9 w-24 animate-pulse rounded-full bg-tint lg:w-full" />
        </div>
        <div className="grid flex-1 grid-cols-2 gap-3 md:grid-cols-3 md:gap-5">
          {CARDS.map((card) => (
            <div key={card} className="card flex flex-col overflow-hidden">
              <div className="aspect-square animate-pulse bg-tint" />
              <div className="flex flex-col gap-2 px-3 pb-4 pt-3 md:px-[18px] md:pb-[18px] md:pt-4">
                <div className="h-3 w-16 animate-pulse rounded bg-tint" />
                <div className="h-5 w-3/4 animate-pulse rounded bg-tint" />
                <div className="h-4 w-1/3 animate-pulse rounded bg-tint" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
