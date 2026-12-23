const THUMBS = Array.from({ length: 4 }, (_, index) => index);

export default function ProductDetailLoading() {
  return (
    <div
      role="status"
      className="wrap flex flex-col gap-8 py-8 md:py-12"
      aria-busy="true"
      aria-label="Cargando producto"
    >
      <div className="h-4 w-48 animate-pulse rounded bg-tint" />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-12">
        <div className="flex flex-col gap-3">
          <div className="aspect-square w-full animate-pulse rounded-[20px] bg-tint" />
          <div className="flex gap-2.5">
            {THUMBS.map((thumb) => (
              <div key={thumb} className="h-[68px] w-[68px] flex-none animate-pulse rounded-xl bg-tint md:h-[84px] md:w-[84px]" />
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-5">
          <div className="h-4 w-24 animate-pulse rounded bg-tint" />
          <div className="h-11 w-3/4 animate-pulse rounded-lg bg-tint" />
          <div className="h-7 w-32 animate-pulse rounded bg-tint" />
          <div className="flex flex-col gap-2">
            <div className="h-4 w-full animate-pulse rounded bg-tint" />
            <div className="h-4 w-5/6 animate-pulse rounded bg-tint" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-tint" />
          </div>
          <div className="h-12 w-full animate-pulse rounded-full bg-tint" />
          <div className="h-12 w-full animate-pulse rounded-full bg-tint" />
        </div>
      </div>
    </div>
  );
}
