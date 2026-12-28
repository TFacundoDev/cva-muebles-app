/**
 * Manual backup of the store data.
 *
 * @returns Card with the backup button and its outcome.
 */
export function BackupCard({ message, busy, onRun }: { message: string | null; busy: boolean; onRun(): void }) {
  return (
    <section className="card flex w-full flex-col items-start gap-3 p-4 md:p-5">
      <h2 className="text-[19px]">Copia de seguridad</h2>
      <p className="text-[14px] text-muted">Hacé una antes de borrar muchos muebles.</p>
      <button type="button" onClick={onRun} disabled={busy} className="btn btn-outline min-h-11">
        {busy ? 'Haciendo la copia…' : 'Hacer una copia ahora'}
      </button>
      <p role="status" className={message ? 'text-[14px] text-muted' : 'sr-only'}>
        {message}
      </p>
    </section>
  );
}
