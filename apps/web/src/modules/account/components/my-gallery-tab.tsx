'use client';

import type { GalleryMineDto, GalleryStatus } from '@cva/shared';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { errorMessage } from '@/shared/api/browser-client';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { Icon, Notice, Spinner } from '@/shared/ui/ui';

const STATUS_BADGE: Record<GalleryStatus, { label: string; className: string }> = {
  pending: {
    label: 'En revisión',
    className: 'border-[#e6c993] bg-[#fdf3df] text-[#7a4f0e]',
  },
  approved: {
    label: 'Publicada',
    className: 'border-[#b5d9c1] bg-[#dcefe2] text-[#17502f]',
  },
  rejected: {
    label: 'No aprobada',
    className: 'border-[#e5b3ab] bg-[#f8dad5] text-[#7a1f14]',
  },
  hidden: {
    label: 'Oculta',
    className: 'border-stone-300 bg-stone-100 text-stone-700',
  },
};

/**
 * Account tab displaying the customer's submitted gallery photos, moderation statuses, and delete controls.
 *
 * @param props - Component properties.
 * @returns User gallery list, empty/error states, and deletion confirmation dialog.
 */
export function MyGalleryTab({
  posts,
  loading,
  error,
  onRetry,
  onDelete,
}: {
  /** Customer's gallery submissions with moderation status. */
  posts: GalleryMineDto[];
  loading: boolean;
  error: string | null;
  /** Callback invoked to retry loading submissions after an error. */
  onRetry: () => void;
  /** Callback that deletes a gallery submission by ID. */
  onDelete: (id: string) => Promise<void>;
}) {
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function confirmDelete() {
    if (!pendingId) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDelete(pendingId);
    } catch (cause) {
      setDeleteError(errorMessage(cause));
    } finally {
      setDeleting(false);
      setPendingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4">
        <p className="text-[15px] text-muted">
          {posts.length === 0
            ? 'Compartí cómo quedó tu mueble CVA en tu casa.'
            : `Subiste ${posts.length} ${posts.length === 1 ? 'foto' : 'fotos'}.`}
        </p>
        <Link href="/galeria/subir" className="btn btn-primary !px-4 !py-2.5 !text-[14px]">
          <Icon name="up" size={17} /> Subir otra foto
        </Link>
      </div>

      {error && (
        <div className="flex flex-col gap-3">
          <Notice kind="error">{error}</Notice>
          <div>
            <button type="button" onClick={onRetry} className="btn btn-outline !px-4 !py-2 !text-[14px]">
              <Icon name="rotate" size={16} /> Reintentar
            </button>
          </div>
        </div>
      )}

      {deleteError && <Notice kind="error">{deleteError}</Notice>}

      {loading && posts.length === 0 ? (
        <div className="card flex justify-center p-10">
          <Spinner label="Cargando tus fotos…" />
        </div>
      ) : posts.length === 0 && !error ? (
        <div className="card flex flex-col items-center gap-4 px-6 py-12 text-center sm:py-16">
          <span className="flex h-14 w-14 items-center justify-center rounded-full border border-line bg-tint text-acc">
            <Icon name="camera" size={26} />
          </span>
          <div className="flex max-w-md flex-col gap-1.5">
            <h2 className="font-serif text-[24px] text-ink">Todavía no subiste fotos</h2>
            <p className="text-[15px] text-muted">
              ¿Ya tenés un mueble de CVA Muebles? Subí una foto de tu espacio y ayudá a otros clientes a inspirarse.
            </p>
          </div>
          <Link href="/galeria/subir" className="btn btn-primary mt-1">
            <Icon name="up" size={17} /> Subir mi primera foto
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => {
            const badge = STATUS_BADGE[post.status];
            return (
              <article
                key={post.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-sm"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-tint">
                  <Image
                    src={post.imageUrl}
                    alt={post.caption || `Foto de ${post.product?.name ?? 'mueble CVA'}`}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover"
                    // Unapproved photos receive an expiring signed URL: serve directly without
                    // going through the image optimizer (avoiding extra domains or cached copies).
                    unoptimized={post.status !== 'approved'}
                  />
                  <span
                    className={`absolute left-3 top-3 rounded-full border px-2.5 py-0.5 text-[12px] font-semibold shadow-sm ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-1.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-serif text-[18px] leading-snug text-ink">
                      {post.product ? (
                        <Link
                          href={`/muebles/${post.product.categorySlug}/${post.product.slug}`}
                          className="transition-colors hover:text-acc"
                        >
                          {post.product.name}
                        </Link>
                      ) : (
                        'Mueble de CVA'
                      )}
                    </h3>
                  </div>
                  {post.caption && <p className="line-clamp-2 text-[14px] text-muted">{post.caption}</p>}
                  <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                    <span className="text-[12px] text-muted">
                      {new Date(post.createdAt).toLocaleDateString('es-AR', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingId(post.id)}
                      className="inline-flex min-h-9 items-center gap-1.5 text-[13.5px] font-semibold text-[#7a1f14] hover:underline"
                    >
                      <Icon name="trash" size={15} /> Eliminar
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={pendingId !== null}
        title="¿Eliminar esta foto?"
        message="Se borra para siempre, también de la galería si ya estaba publicada."
        confirmLabel="Eliminar foto"
        destructive
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingId(null)}
      />
    </div>
  );
}
