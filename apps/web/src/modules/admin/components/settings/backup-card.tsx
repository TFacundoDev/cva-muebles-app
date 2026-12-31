import { Icon } from '@/shared/ui/ui';
import { WoodGrain } from '../shell/wood-grain';

/**
 * Manual backup of the store data.
 *
 * @returns Walnut strip with the backup button and its outcome.
 */
export function BackupCard({ message, busy, onRun }: { message: string | null; busy: boolean; onRun(): void }) {
  return (
    <section className="relative flex w-full flex-col gap-4 overflow-hidden rounded-2xl bg-walnut p-5 text-white md:flex-row md:items-center md:p-6 [&_:focus-visible]:outline-tint">
      <WoodGrain horizontal className="opacity-[0.1]" />
      <span className="relative flex h-12 w-12 flex-none items-center justify-center rounded-xl bg-white/10 text-honey-soft">
        <Icon name="box" size={24} />
      </span>
      <div className="relative flex min-w-0 flex-1 flex-col gap-1">
        <h2 className="text-[21px]">Copia de seguridad</h2>
        <p className="text-[14px] text-white/80">Hacé una antes de borrar muchos muebles.</p>
        <p role="status" className={message ? 'text-[14px] font-semibold text-honey-soft' : 'sr-only'}>
          {message}
        </p>
      </div>
      <button
        type="button"
        onClick={onRun}
        disabled={busy}
        className="btn relative min-h-11 flex-none border-white bg-white text-ink hover:bg-tint"
      >
        {busy ? 'Haciendo la copia…' : 'Hacer una copia ahora'}
      </button>
    </section>
  );
}
