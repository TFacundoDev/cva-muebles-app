import type { GalleryAdminDto } from '@cva/shared';
import { Icon, type IconName } from '@/shared/ui/ui';

/** Moderation callbacks shared by the cards and the large view. */
export interface GalleryActionHandlers {
  onModerate(post: GalleryAdminDto, next: 'approved' | 'rejected' | 'hidden'): void;
  onRemove(post: GalleryAdminDto): void;
}

/**
 * The two moderation buttons that apply to a photo. While busy they ignore clicks
 * but stay focusable.
 *
 * @returns Button pair of equal width.
 */
export function GalleryActions({
  post,
  busy,
  onModerate,
  onRemove,
}: GalleryActionHandlers & { post: GalleryAdminDto; busy: boolean }) {
  const button = (label: string, icon: IconName, style: string, action: () => void) => (
    <button
      type="button"
      aria-disabled={busy}
      onClick={() => {
        if (!busy) action();
      }}
      className={`btn ${style} min-h-11 min-w-0 flex-1 !gap-1.5 !px-2 aria-disabled:cursor-progress aria-disabled:opacity-50`}
    >
      <Icon name={icon} size={17} className="hidden @min-[240px]:block" />
      {label}
    </button>
  );
  const remove = () => button('Borrar', 'trash', 'btn-outline', () => onRemove(post));

  return (
    <div className="flex gap-2">
      {post.status !== 'approved' &&
        button('Aprobar', 'check', 'border-pine bg-pine text-white hover:brightness-110', () =>
          onModerate(post, 'approved'),
        )}
      {post.status === 'pending' && button('Rechazar', 'x', 'btn-outline', () => onModerate(post, 'rejected'))}
      {post.status === 'approved' && button('Ocultar', 'eye-off', 'btn-outline', () => onModerate(post, 'hidden'))}
      {post.status !== 'pending' && remove()}
    </div>
  );
}
