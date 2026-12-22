import type { GalleryPostDto } from '@cva/shared';
import Link from 'next/link';

/**
 * Foto de la galería de clientes. Por defecto el nombre va en una etiqueta
 * sobre la foto; con `below`, el mueble y el autor van debajo.
 */
export function GalleryTile({ post, label, below = false }: { post: GalleryPostDto; label?: string; below?: boolean }) {
  const caption = label ?? (post.product ? `${post.product.name} · ${post.authorName}` : post.authorName);
  const alt = post.caption || `Foto de ${post.authorName}${post.product ? `: ${post.product.name}` : ''}`;
  const tile = below ? (
    <figure className="flex flex-col gap-2.5">
      <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-tint">
        <img src={post.imageUrl} alt={alt} loading="lazy" className="h-full w-full object-cover" />
      </div>
      <figcaption className="flex min-w-0 flex-col gap-0.5">
        <b className="truncate text-[14px] font-semibold md:text-[15px]">
          {post.product?.name ?? 'Mueble de CVA'}
        </b>
        <span className="truncate text-[13px] text-muted">{post.authorName}</span>
      </figcaption>
    </figure>
  ) : (
    <figure className="relative aspect-[4/3] overflow-hidden rounded-[14px] bg-tint">
      <img src={post.imageUrl} alt={alt} loading="lazy" className="h-full w-full object-cover" />
      <figcaption className="absolute bottom-2.5 left-2.5 max-w-[calc(100%-20px)] truncate rounded-full bg-white/90 px-2.5 py-1 text-[12px] font-medium">
        {caption}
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
