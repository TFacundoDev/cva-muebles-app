import type { GalleryAdminDto } from '@cva/shared';
import Image from 'next/image';
import Link from 'next/link';
import { Icon, Notice, Spinner } from '@/shared/ui/ui';

/**
 * Newest customer photos awaiting moderation, approvable or rejectable in place.
 *
 * @returns Photo tiles with moderation buttons, an up-to-date state, or the loading and error states.
 */
export function PendingPhotos({
  photos,
  total,
  loading,
  loadError,
  moderationError,
  moderating,
  onModerate,
}: {
  photos: GalleryAdminDto[] | null;
  total: number;
  loading: boolean;
  loadError: string | null;
  moderationError: string | null;
  moderating: ReadonlySet<string>;
  onModerate: (post: GalleryAdminDto, next: 'approved' | 'rejected') => void;
}) {
  const needsReview = Boolean(photos?.length);

  return (
    <section className={`card flex min-w-0 flex-col gap-4 p-4 md:p-5 ${needsReview ? 'border-acc/60' : ''}`}>
      <h2 className="text-[22px]">Fotos nuevas</h2>
      {loadError && <Notice kind="error">No se pudieron cargar las fotos. {loadError}</Notice>}
      {moderationError && <Notice kind="error">{moderationError}</Notice>}
      {loading && <Spinner />}

      {!loading && !loadError && photos?.length === 0 && (
        <p className="flex items-center gap-2.5 text-[15px] text-muted">
          <Icon name="check" size={18} className="text-wa" /> Estás al día
        </p>
      )}

      {photos && photos.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {photos.map((post) => (
            <li key={post.id} className="flex min-w-0 flex-col gap-2">
              <a
                href={post.imageUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Abrir la foto de ${post.authorName}`}
                className="block rounded-xl"
              >
                <Image
                  src={post.imageUrl}
                  alt=""
                  width={240}
                  height={240}
                  unoptimized
                  className="aspect-square w-full md:aspect-[4/3] rounded-xl bg-tint object-cover"
                />
              </a>
              <span className="truncate text-[14px]">{post.authorName}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  aria-label={`Aprobar foto de ${post.authorName}`}
                  disabled={moderating.has(post.id)}
                  onClick={() => onModerate(post, 'approved')}
                  className="btn btn-wa h-11 w-11 flex-none !p-0"
                >
                  <Icon name="check" size={20} />
                </button>
                <button
                  type="button"
                  aria-label={`Rechazar foto de ${post.authorName}`}
                  disabled={moderating.has(post.id)}
                  onClick={() => onModerate(post, 'rejected')}
                  className="btn btn-outline h-11 w-11 flex-none !p-0"
                >
                  <Icon name="x" size={20} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {photos && total > photos.length && (
        <Link href="/admin/galeria" className="btn btn-outline min-h-11 self-start">
          Ver las {total} pendientes
        </Link>
      )}
    </section>
  );
}
