import { MODEL_STATUS_LABELS, type ModelStatus } from '@cva/shared';
import { Icon } from '@/shared/ui/ui';

/**
 * Badge showing a product's 3D model status. Text conveys the status; color is purely decorative.
 *
 * @returns Status pill element or a muted fallback label when no model exists.
 */
export function ModelBadge({ status }: { status: ModelStatus | null }) {
  if (!status) return <span className="whitespace-nowrap text-[13px] text-muted">Sin modelo</span>;
  const style =
    status === 'error'
      ? 'bg-[#f8dad5] text-[#9b2c1f]'
      : status === 'ready'
        ? 'bg-river-soft text-river'
        : 'bg-honey-soft text-honey-ink';
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold ${style}`}
    >
      <Icon name="cube" size={13} />
      {MODEL_STATUS_LABELS[status]}
    </span>
  );
}
