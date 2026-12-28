import type { GalleryAdminDto } from '@cva/shared';
import Image from 'next/image';
import { timeSince } from '../../utils/time-ago';
import { type GalleryActionHandlers, GalleryActions } from './gallery-actions';

/**
 * Photo-first moderation card. The photo opens the large view.
 *
 * @returns List item whose actions align with the neighbouring cards.
 */
export function GalleryCard({
  post,
  busy,
  onOpen,
  ...actions
}: GalleryActionHandlers & { post: GalleryAdminDto; busy: boolean; onOpen(): void }) {
  return (
    <li className="card @container flex min-w-0 flex-col overflow-hidden">
      <button
        type="button"
        data-gallery-photo
        aria-label={`Ampliar la foto de ${post.authorName}`}
        onClick={onOpen}
        className="relative block aspect-square w-full cursor-zoom-in bg-tint focus-visible:-outline-offset-4"
      >
        <Image src={post.imageUrl} alt="" fill unoptimized className="object-cover" />
      </button>
      <div className="flex flex-1 flex-col gap-3 p-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="truncate text-[17px]">{post.product?.name ?? 'Mueble que ya no está publicado'}</h2>
          <p className="flex min-w-0 text-[14px] text-muted">
            <span className="truncate">{post.authorName}</span>
            <span className="flex-none">, {timeSince(post.createdAt)}</span>
          </p>
          {post.caption && <p className="line-clamp-2 text-[14px] [overflow-wrap:anywhere]">{post.caption}</p>}
        </div>
        <div className="mt-auto">
          <GalleryActions post={post} busy={busy} {...actions} />
        </div>
      </div>
    </li>
  );
}
