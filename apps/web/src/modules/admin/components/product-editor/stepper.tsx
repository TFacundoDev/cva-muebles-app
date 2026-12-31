import type { ProductAdminDto } from '@cva/shared';
import { Icon } from '@/shared/ui/ui';
import { STEPS, type StepId } from '../../hooks/use-product-editor';

function isComplete(id: StepId, product: ProductAdminDto | null): boolean {
  if (!product) return false;
  if (id === 'fotos') return product.images.length > 0;
  if (id === 'modelo') return !!product.model;
  if (id === 'publicar') return product.status === 'published';
  return true;
}

/**
 * The four editor steps as tabs, each with its number or a check once complete.
 * A product that is not saved yet only allows the data step.
 *
 * @returns Step tab list.
 */
export function Stepper({
  step,
  product,
  onSelect,
}: {
  step: StepId;
  product: ProductAdminDto | null;
  onSelect(step: StepId): void;
}) {
  return (
    <div className="grid grid-cols-4" role="tablist" aria-label="Pasos">
      {STEPS.map((item, index) => {
        const current = step === item.id;
        const complete = isComplete(item.id, product);
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={current}
            disabled={!product && item.id !== 'datos'}
            onClick={() => onSelect(item.id)}
            className={`flex min-h-16 min-w-0 cursor-pointer flex-col items-center justify-center gap-1.5 border-b-2 pb-2 text-[13px] disabled:cursor-not-allowed disabled:opacity-40 ${
              current ? 'border-acc font-semibold text-ink' : 'border-line text-muted'
            }`}
          >
            <span
              aria-hidden="true"
              className={`flex h-7 w-7 items-center justify-center rounded-full border text-[13px] font-semibold ${
                current
                  ? 'border-ink bg-ink text-white'
                  : complete
                    ? 'border-pine bg-pine-soft text-pine'
                    : 'border-line bg-white'
              }`}
            >
              {complete ? <Icon name="check" size={15} /> : index + 1}
            </span>
            <span className="max-w-full truncate">{item.label}</span>
            {complete && <span className="sr-only">, completo</span>}
          </button>
        );
      })}
    </div>
  );
}
