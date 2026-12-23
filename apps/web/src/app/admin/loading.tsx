const ROWS = Array.from({ length: 5 }, (_, index) => index);

export default function AdminLoading() {
  return (
    <div role="status" className="flex flex-col gap-6" aria-busy="true" aria-label="Cargando panel">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="h-8 w-52 animate-pulse rounded-lg bg-tint" />
        <div className="h-10 w-36 animate-pulse rounded-full bg-tint" />
      </div>
      <div className="card flex flex-col gap-3 p-4 md:p-6">
        {ROWS.map((row) => (
          <div key={row} className="flex items-center gap-4 border-b border-line pb-3 last:border-b-0 last:pb-0">
            <div className="h-12 w-12 flex-none animate-pulse rounded-lg bg-tint" />
            <div className="flex flex-1 flex-col gap-2">
              <div className="h-4 w-1/3 animate-pulse rounded bg-tint" />
              <div className="h-3 w-1/5 animate-pulse rounded bg-tint" />
            </div>
            <div className="h-8 w-20 animate-pulse rounded-full bg-tint" />
          </div>
        ))}
      </div>
    </div>
  );
}
