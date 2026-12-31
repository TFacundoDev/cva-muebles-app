import { PRODUCT_STATUS_LABELS, type ProductStatus } from '@cva/shared';
import { Icon, type IconName } from '@/shared/ui/ui';

const STYLES: Record<ProductStatus, string> = {
  published: 'bg-pine-soft text-pine',
  draft: 'bg-honey-soft text-honey-ink',
  hidden: 'bg-river-soft text-river',
};

const ICONS: Record<ProductStatus, IconName> = { published: 'store', draft: 'edit', hidden: 'eye-off' };

/** Left edge of a product in a list, in the color of its status. */
export const STATUS_EDGE: Record<ProductStatus, string> = {
  published: 'border-l-pine',
  draft: 'border-l-[#c08a3e]',
  hidden: 'border-l-river',
};

/**
 * Badge showing a product's publication status. Text conveys the status; color reinforces it.
 *
 * @returns Status pill element.
 */
export function StatusBadge({ status }: { status: ProductStatus }) {
  return (
    <span
      className={`inline-flex flex-none items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold ${STYLES[status]}`}
    >
      <Icon name={ICONS[status]} size={13} />
      {PRODUCT_STATUS_LABELS[status]}
    </span>
  );
}
