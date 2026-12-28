import { Icon } from '@/shared/ui/ui';
import { WoodGrain } from '../shell/wood-grain';

/**
 * Category filter of the store catalog, in its current order.
 *
 * @returns Non-interactive sample on a pine panel.
 */
export function CatalogMenuPreview({ names }: { names: string[] }) {
  return (
    <div className="relative flex overflow-hidden bg-pine p-5">
      <WoodGrain className="opacity-[0.1]" />
      <figure
        aria-label="Así queda el menú del catálogo"
        className="relative m-auto flex w-full max-w-[300px] flex-col rounded-xl bg-bg px-4 py-3.5 shadow-[0_14px_28px_rgba(31,27,24,0.3)]"
      >
        <span className="mb-1 text-[13px] font-bold tracking-[.1em] text-muted uppercase">Categorías</span>
        {['Todos', ...names].map((name, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: names may repeat and rows hold no state.
          <span key={index} className="flex items-center gap-2.5 py-1.5 text-[15px]">
            <span
              className={`flex h-[18px] w-[18px] flex-none items-center justify-center rounded-[4px] border ${
                index === 0 ? 'border-acc bg-acc text-white' : 'border-muted bg-white'
              }`}
            >
              {index === 0 && <Icon name="check" size={14} />}
            </span>
            <span className="min-w-0 [overflow-wrap:anywhere]">{name}</span>
          </span>
        ))}
      </figure>
    </div>
  );
}
