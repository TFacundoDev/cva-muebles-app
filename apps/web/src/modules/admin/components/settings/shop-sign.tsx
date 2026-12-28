import { CvaLogo } from '@/shared/ui/cva-logo';

/**
 * Logo, name, and tagline as in the store's header, drawn as a sign hanging from two ropes.
 *
 * @returns Non-interactive sample.
 */
export function ShopSign({ name, tagline, logoUrl }: { name: string; tagline: string; logoUrl: string | null }) {
  return (
    <figure aria-label="Así se ve el encabezado" className="flex flex-1 flex-col items-center px-5">
      <span aria-hidden="true" className="flex min-h-12 w-36 flex-1 justify-between">
        <span className="w-0.5 bg-honey-soft/60" />
        <span className="w-0.5 bg-honey-soft/60" />
      </span>
      <div className="flex max-w-full items-center gap-3 rounded-xl border border-white/15 bg-ink px-5 py-5 shadow-[0_14px_28px_rgba(31,27,24,0.45)]">
        <CvaLogo logoUrl={logoUrl} />
        <span className="flex min-w-0 flex-col leading-none">
          <span className="truncate font-serif text-[22px] leading-tight font-bold tracking-tight text-[#faf8f5]">
            {name}
          </span>
          {tagline && (
            <span className="mt-1 truncate text-[11px] uppercase tracking-[0.18em] text-footer">{tagline}</span>
          )}
        </span>
      </div>
      <span aria-hidden="true" className="min-h-10 flex-1" />
    </figure>
  );
}
