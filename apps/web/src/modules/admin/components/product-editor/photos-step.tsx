'use client';

import { IMAGE_CONTENT_TYPES, type ImageDto, type ProductAdminDto } from '@cva/shared';
import { useState } from 'react';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { Icon, Notice } from '@/shared/ui/ui';
import { useProductPhotosStep } from '../../hooks/use-product-editor';
import { PhotoTile } from './photo-tile';

const ACCEPTED: readonly string[] = IMAGE_CONTENT_TYPES;

/**
 * Editor step 2: upload, reorder, and delete product photos.
 *
 * @returns Photo grid with a drop target upload tile and next-step button.
 */
export function PhotosStep({
  product,
  onChange,
  onNext,
}: {
  /** Product whose gallery images are being managed. */
  product: ProductAdminDto;
  /** Receives the update to apply on the latest product after photo mutations. */
  onChange(update: (current: ProductAdminDto) => ProductAdminDto): void;
  /** Callback invoked to advance to the 3D model step. */
  onNext(): void;
}) {
  const { inputRef, progress, error, add, move, makeCover, remove } = useProductPhotosStep({ product, onChange });
  const [dragging, setDragging] = useState(false);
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
      <p className="text-[14px] text-muted">Mejor con el mueble entero y fondo liso.</p>
      {error && <Notice kind="error">{error}</Notice>}

      <ul className="grid max-w-[720px] grid-cols-2 gap-3 md:grid-cols-3">
        {product.images.map((image, index) => (
          <PhotoTile
            key={image.id}
            image={image}
            index={index}
            total={product.images.length}
            onMove={(step) => void move(index, step)}
            onCover={() => void makeCover(index)}
            onDelete={() => setPending(image)}
          />
        ))}
        <li>
          <button
            type="button"
            disabled={progress !== null}
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              if (progress !== null) return;
              void add([...event.dataTransfer.files].filter((file) => ACCEPTED.includes(file.type)));
            }}
            className={`flex aspect-square w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-3 text-center text-[14px] text-muted hover:border-acc ${
              dragging ? 'border-acc bg-tint' : 'border-line bg-white'
            }`}
          >
            <Icon name="up" size={26} />
            {progress ?? 'Agregar fotos'}
          </button>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={IMAGE_CONTENT_TYPES.join(',')}
            className="sr-only"
            tabIndex={-1}
            aria-label="Elegir fotos"
            onChange={(event) => void add(event.target.files)}
          />
        </li>
      </ul>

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
