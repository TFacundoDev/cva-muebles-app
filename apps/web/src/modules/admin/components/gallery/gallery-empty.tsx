import type { GalleryStatus } from '@cva/shared';
import { Icon, type IconName } from '@/shared/ui/ui';

const EMPTY: Record<GalleryStatus, { icon: IconName; text: string }> = {
  pending: { icon: 'check', text: 'No hay fotos esperando revisión.' },
  approved: { icon: 'photo', text: 'No hay fotos aprobadas.' },
  rejected: { icon: 'x', text: 'No hay fotos rechazadas.' },
  hidden: { icon: 'eye-off', text: 'No hay fotos ocultas.' },
};

/**
 * Empty state of one status tab.
 *
 * @returns Icon, short text and, when offered, a shortcut to the approved photos.
 */
export function GalleryEmpty({
  status,
  onShowApproved,
}: {
  status: GalleryStatus;
  onShowApproved: (() => void) | null;
}) {
  const { icon, text } = EMPTY[status];
  return (
    <div className="card flex flex-col items-center gap-3 px-5 py-10 text-center">
      <Icon name={icon} size={28} className="text-oak" />
      <p className="text-muted">{text}</p>
      {onShowApproved && (
        <button type="button" onClick={onShowApproved} className="btn btn-outline min-h-11">
          Ver las aprobadas
        </button>
      )}
    </div>
  );
}
