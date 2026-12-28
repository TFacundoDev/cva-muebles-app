import { PRODUCT_STATUS_LABELS, type ProductStatus } from '@cva/shared';

const STYLES: Record<ProductStatus, string> = {
  published: 'bg-pine-soft text-pine',
  draft: 'bg-honey-soft text-honey-ink',
  hidden: 'bg-tint text-muted',
};

/**
 * Badge showing a product's publication status. Text conveys the status; color reinforces it.
 *
 * @returns Status pill element.
 */
export function StatusBadge({ status }: { status: ProductStatus }) {
  return (
    <span
      className={`inline-block flex-none whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold ${STYLES[status]}`}
    >
      {PRODUCT_STATUS_LABELS[status]}
    </span>
  );
}
