'use client';

export default function StoreErrorPage({ retry }: { error: Error; retry: () => void }) {
  return (
    <main className="wrap flex min-h-[60vh] flex-col items-start justify-center gap-5">
      <span className="eyebrow">Algo salió mal</span>
      <h1 className="text-[32px] md:text-[42px]">No pudimos cargar esta sección</h1>
      <p className="max-w-[480px] text-muted">Suele ser algo momentáneo. Probá de nuevo en unos segundos.</p>
      <button type="button" onClick={() => retry()} className="btn btn-primary">
        Reintentar
      </button>
    </main>
  );
}
