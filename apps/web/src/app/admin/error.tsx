'use client';

export default function AdminErrorPage({ retry }: { error: Error; retry: () => void }) {
  return (
    <div className="card flex min-h-[40vh] flex-col items-start justify-center gap-4 p-6 md:p-10">
      <span className="eyebrow">Panel</span>
      <h1 className="text-[28px] md:text-[34px]">No pudimos cargar esta vista del panel</h1>
      <p className="max-w-[480px] text-muted">Verificá tu conexión o volvé a intentar en unos segundos.</p>
      <button type="button" onClick={() => retry()} className="btn btn-primary">
        Reintentar
      </button>
    </div>
  );
}
