'use client';

import { GALLERY_STATUSES, type GalleryStatus } from '@cva/shared';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { Notice } from '@/shared/ui/ui';
import { type FilterTile, FilterTiles } from '../components/filter-tiles';
import { GalleryCard } from '../components/gallery/gallery-card';
import { GalleryDialog } from '../components/gallery/gallery-dialog';
import { GalleryEmpty } from '../components/gallery/gallery-empty';
import { GALLERY_GRID } from '../components/gallery/gallery-grid';
import { GallerySkeleton } from '../components/gallery/gallery-skeleton';
import { useAdminGallery } from '../hooks/use-admin-gallery';
import { useGalleryViewer } from '../hooks/use-gallery-viewer';

const TILES: Record<GalleryStatus, Pick<FilterTile<GalleryStatus>, 'label' | 'icon' | 'tone'>> = {
  pending: { label: 'Pendientes', icon: 'clock', tone: 'brick' },
  approved: { label: 'Aprobadas', icon: 'photo', tone: 'pine' },
  rejected: { label: 'Rechazadas', icon: 'x', tone: 'oak' },
  hidden: { label: 'Ocultas', icon: 'eye-off', tone: 'river' },
};

/**
 * Moderation: nothing is published in the gallery until approved by the owner.
 *
 * @returns Status blocks, photo grid, large view, and delete confirmation dialog.
 */
export function AdminGalleryView() {
  const {
    status,
    setStatus,
    posts,
    counts,
    error,
    busyIds,
    moderate,
    pendingDelete,
    deleting,
    requestRemove,
    cancelRemove,
    confirmRemove,
  } = useAdminGallery();
  const items = posts.data?.items ?? [];
  const viewer = useGalleryViewer(items);
  const actions = {
    onModerate: (...args: Parameters<typeof moderate>) => void moderate(...args),
    onRemove: requestRemove,
  };

  return (
    <>
      <h1 data-gallery-title tabIndex={-1} className="text-[34px] md:text-[40px]">
        Galería
      </h1>
      <FilterTiles<GalleryStatus>
        label="Estado de las fotos"
        options={GALLERY_STATUSES.map((value) => ({
          value,
          count: counts.data?.[value] ?? null,
          ...TILES[value],
        }))}
        value={status}
        onChange={setStatus}
      />

      {(error ?? posts.error) && <Notice kind="error">{error ?? posts.error}</Notice>}

      {posts.loading ? (
        <GallerySkeleton />
      ) : items.length > 0 ? (
        <ul className={GALLERY_GRID}>
          {items.map((post) => (
            <GalleryCard
              key={post.id}
              post={post}
              busy={busyIds.has(post.id)}
              onOpen={() => viewer.open(post)}
              {...actions}
            />
          ))}
        </ul>
      ) : (
        posts.data && (
          <GalleryEmpty
            status={status}
            onShowApproved={status === 'pending' && counts.data?.approved ? () => setStatus('approved') : null}
          />
        )
      )}

      {viewer.current && (
        <GalleryDialog
          post={viewer.current}
          busy={busyIds.has(viewer.current.id)}
          error={error}
          suspended={pendingDelete !== null}
          onPrevious={viewer.previous}
          onNext={viewer.next}
          onClose={viewer.close}
          {...actions}
        />
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Borrar foto"
        message="¿Borrar esta foto para siempre?"
        confirmLabel="Borrar"
        destructive
        busy={deleting}
        onConfirm={confirmRemove}
        onCancel={cancelRemove}
      />
    </>
  );
}
