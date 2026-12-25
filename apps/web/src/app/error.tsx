'use client';

// Shown when a page fails to load (for example, if the API does not respond).
export default function ErrorPage({ retry }: { error: Error; retry: () => void }) {
  return (
    <main className="wrap flex min-h-[70vh] flex-col items-start justify-center gap-5">
      <span className="eyebrow">Algo salió mal</span>
      <h1 className="text-[34px] md:text-[46px]">No pudimos cargar esta página</h1>
      <p className="max-w-[480px] text-muted">Suele ser algo momentáneo. Probá de nuevo en unos segundos.</p>
      <button type="button" onClick={() => retry()} className="btn btn-primary">
        Reintentar
      </button>
    </main>
  );
}
