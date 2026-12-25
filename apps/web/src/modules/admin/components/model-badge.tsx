import { MODEL_STATUS_LABELS, type ModelStatus } from '@cva/shared';

/**
 * Badge showing a product's 3D model status. Text conveys the status; color is purely decorative.
 *
 * @returns Status pill element or a muted fallback label when no model exists.
 */
export function ModelBadge({ status }: { status: ModelStatus | null }) {
  if (!status) return <span className="text-[13px] text-muted">Sin modelo</span>;
  const style =
    status === 'error'
      ? 'bg-[#f8dad5] text-[#9b2c1f]'
      : status === 'ready'
        ? 'bg-[#dcefe2] text-[#1f6b3f]'
        : 'bg-[#f6e7bf] text-[#7a5200]';
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold ${style}`}>
      {MODEL_STATUS_LABELS[status]}
    </span>
  );
}
