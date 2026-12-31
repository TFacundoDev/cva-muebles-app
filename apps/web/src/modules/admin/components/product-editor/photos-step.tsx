'use client';

import type { ImageDto, ProductAdminDto } from '@cva/shared';
import { useState } from 'react';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { Icon, Notice } from '@/shared/ui/ui';
import { useProductPhotosStep } from '../../hooks/use-product-editor';
import { PhotoGrid } from './photo-grid';

/**
 * Editor step 2: upload, reorder, and delete product photos.
 *
 * @returns Photo grid with a drop target upload tile and next-step button.
 */
export function PhotosStep({
  product,
  failedPhotos,
  onChange,
  onNext,
}: {
  /** Product whose gallery images are being managed. */
  product: ProductAdminDto;
  /** Photos picked while creating the product that could not be uploaded. */
  failedPhotos: number;
  /** Receives the update to apply on the latest product after photo mutations. */
  onChange(update: (current: ProductAdminDto) => ProductAdminDto): void;
  /** Callback invoked to advance to the 3D model step. */
  onNext(): void;
}) {
  const { progress, error, add, move, makeCover, remove } = useProductPhotosStep({ product, failedPhotos, onChange });
  const [pending, setPending] = useState<ImageDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    if (!pending) return;
    setDeleting(true);
    await remove(pending);
    setDeleting(false);
    setPending(null);
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <Notice kind="error">{error}</Notice>}

      <PhotoGrid
        images={product.images}
        progress={progress}
        onAdd={(files) => void add(files)}
        onMove={(index, step) => void move(index, step)}
        onCover={(index) => void makeCover(index)}
        onDelete={setPending}
      />

      <div>
        <button type="button" onClick={onNext} className="btn btn-outline !min-h-11">
          Seguir con el modelo 3D <Icon name="right" size={16} />
        </button>
      </div>

      <ConfirmDialog
        open={!!pending}
        title="Borrar foto"
        message="¿Borrar esta foto? No se puede deshacer."
        confirmLabel="Borrar"
        destructive
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}
