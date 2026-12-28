import type { GalleryAdminDto } from '@cva/shared';
import Image from 'next/image';
import { timeSince } from '../../utils/time-ago';
import { PersonAvatar } from '../person-avatar';
import { WoodGrain } from '../shell/wood-grain';
import { type GalleryActionHandlers, GalleryActions } from './gallery-actions';

/**
 * Photo-first moderation card: the photo hangs in a wooden frame and opens the large view.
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
      <div className="relative overflow-hidden bg-oak p-3">
        <WoodGrain className="opacity-[0.2]" />
        <button
          type="button"
          data-gallery-photo
          aria-label={`Ampliar la foto de ${post.authorName}`}
          onClick={onOpen}
          className="relative block aspect-square w-full cursor-zoom-in overflow-hidden border-[6px] border-bg bg-tint shadow-[0_4px_14px_rgba(31,27,24,0.5)] outline-offset-0 focus-visible:outline-[3px] focus-visible:outline-ink"
        >
          <Image src={post.imageUrl} alt="" fill unoptimized className="object-cover" />
        </button>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <PersonAvatar email={post.authorEmail} name={post.authorName} avatarUrl={post.authorAvatarUrl} />
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 className="truncate text-[17px]">{post.product?.name ?? 'Mueble que ya no está publicado'}</h2>
            <p className="flex min-w-0 text-[14px] text-muted">
              <span className="truncate">{post.authorName}</span>
              <span className="flex-none">, {timeSince(post.createdAt)}</span>
            </p>
          </div>
        </div>
        {post.caption && (
          <p className="rounded-xl bg-clay-soft px-3 py-2 text-[14px]">
            <span className="line-clamp-2 [overflow-wrap:anywhere]">{post.caption}</span>
          </p>
        )}
        <div className="mt-auto">
          <GalleryActions post={post} busy={busy} {...actions} />
        </div>
      </div>
    </li>
  );
}
