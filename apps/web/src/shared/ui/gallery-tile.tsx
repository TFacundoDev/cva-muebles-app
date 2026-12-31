import type { GalleryPostDto } from '@cva/shared';
import Image from 'next/image';
import Link from 'next/link';
import { UserAvatar } from '@/shared/ui/user-avatar';

/**
 * Customer gallery photo tile with optional link to the featured product.
 *
 * @remarks
 * By default the label sits over a bottom dark gradient; with `below`, the furniture
 * name and author are rendered underneath the image.
 */
export function GalleryTile({ post, label, below = false }: { post: GalleryPostDto; label?: string; below?: boolean }) {
  const caption = label ?? (post.product ? `${post.product.name} · ${post.authorName}` : post.authorName);
  const alt = post.caption || `Foto de ${post.authorName}${post.product ? `: ${post.product.name}` : ''}`;
  const tile = below ? (
    <figure className="group flex flex-col gap-2">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-tint">
        <Image
          src={post.imageUrl}
          alt={alt}
          fill
          sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
        />
      </div>
      <figcaption className="flex min-w-0 flex-col gap-1 px-0.5">
        <b className="truncate text-[13.5px] font-semibold leading-snug text-ink">
          {post.product?.name ?? 'Mueble de CVA'}
        </b>
        <span className="flex min-w-0 items-center gap-1.5 text-[12px] text-muted">
          <UserAvatar size="xs" name={post.authorName} avatarUrl={post.authorAvatarUrl} />
          <span className="truncate">{post.authorName}</span>
        </span>
      </figcaption>
    </figure>
  ) : (
    <figure className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-tint">
      <Image
        src={post.imageUrl}
        alt={alt}
        fill
        sizes="(max-width: 768px) 50vw, 25vw"
        className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
      />
      <figcaption className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-ink/80 via-ink/15 to-transparent px-3 py-2.5 text-[12px] font-medium text-[#faf8f5]">
        <UserAvatar size="xs" name={post.authorName} avatarUrl={post.authorAvatarUrl} className="ring-white/30" />
        <span className="truncate">{caption}</span>
      </figcaption>
    </figure>
  );
  if (!post.product) return tile;
  return (
    <Link href={`/muebles/${post.product.categorySlug}/${post.product.slug}`} className="block">
      {tile}
    </Link>
  );
}
