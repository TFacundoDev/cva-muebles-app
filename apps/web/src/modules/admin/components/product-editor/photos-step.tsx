'use client';

import { IMAGE_CONTENT_TYPES, type ProductAdminDto } from '@cva/shared';
import Image from 'next/image';
import { Icon, Notice } from '@/shared/ui/ui';
import { useProductPhotosStep } from '../../hooks/use-product-editor';

/**
 * Editor step 2: upload, reorder, and delete product photos.
 *
 * @returns Photo grid with upload tile, reorder/delete controls, and next-step button.
 */
export function PhotosStep({
  product,
  onChange,
  onNext,
}: {
  /** Product whose gallery images are being managed. */
  product: ProductAdminDto;
  /** Callback invoked with the updated product DTO after photo mutations. */
  onChange(product: ProductAdminDto): void;
  /** Callback invoked to advance to the 3D model step. */
  onNext(): void;
}) {
  const { inputRef, progress, error, add, move, remove } = useProductPhotosStep({ product, onChange });

  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-[640px] text-[14px] text-muted">
        La primera foto es la portada del catálogo. Quedan mejor con el mueble entero y fondo liso. Se convierten
        solas a un formato liviano.
      </p>
      {error && <Notice kind="error">{error}</Notice>}

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 md:gap-4">
        {product.images.map((image, index) => (
          <li key={image.id} className="card flex flex-col gap-2 !rounded-xl p-2">
            <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-tint">
              <Image
                src={image.url}
                alt={`Foto ${index + 1}`}
                width={240}
                height={240}
                unoptimized
                className="h-[84%] w-[84%] object-contain"
              />
              {index === 0 && <span className="absolute left-2 top-2 rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-white">Portada</span>}
            </div>
            <div className="flex items-center justify-between">
              <div className="flex">
                <button type="button" disabled={index === 0} onClick={() => void move(index, -1)} aria-label="Mover antes" className="flex h-10 w-10 items-center justify-center disabled:opacity-30">
                  <Icon name="left" size={18} />
                </button>
                <button type="button" disabled={index === product.images.length - 1} onClick={() => void move(index, 1)} aria-label="Mover después" className="flex h-10 w-10 items-center justify-center disabled:opacity-30">
                  <Icon name="right" size={18} />
                </button>
              </div>
              <button type="button" onClick={() => void remove(image)} aria-label={`Borrar foto ${index + 1}`} className="flex h-10 w-10 items-center justify-center text-acc">
                <Icon name="trash" size={18} />
              </button>
            </div>
          </li>
        ))}
        <li>
          <button
            type="button"
            disabled={progress !== null}
            onClick={() => inputRef.current?.click()}
            className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line bg-white p-3 text-center text-[14px] text-muted hover:border-acc"
          >
            <Icon name="up" size={26} />
            {progress ?? 'Agregar fotos'}
          </button>
          <input ref={inputRef} type="file" multiple accept={IMAGE_CONTENT_TYPES.join(',')} className="sr-only" aria-label="Elegir fotos" onChange={(event) => void add(event.target.files)} />
        </li>
      </ul>

      <div>
        <button type="button" onClick={onNext} className="btn btn-outline">
          Seguir con el modelo 3D <Icon name="right" size={16} />
        </button>
      </div>
    </div>
  );
}
