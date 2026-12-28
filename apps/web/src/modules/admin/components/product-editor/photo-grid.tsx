'use client';

import { IMAGE_CONTENT_TYPES, type ImageDto } from '@cva/shared';
import { useRef, useState } from 'react';
import { Icon } from '@/shared/ui/ui';
import { PhotoTile } from './photo-tile';

const ACCEPTED: readonly string[] = IMAGE_CONTENT_TYPES;

/**
 * Product photos with their controls, plus a tile that adds several at once by picking or dropping them.
 *
 * @returns Hint and photo grid.
 */
export function PhotoGrid({
  images,
  progress,
  onAdd,
  onMove,
  onCover,
  onDelete,
}: {
  /** Photos in display order; the first one is the cover. */
  images: ImageDto[];
  /** Upload progress shown in the add tile, which stays blocked meanwhile. `null` when idle. */
  progress: string | null;
  onAdd(files: File[]): void;
  onMove(index: number, step: -1 | 1): void;
  onCover(index: number): void;
  onDelete(image: ImageDto): void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[14px] text-muted">Podés elegir varias: en la ficha se ven todas.</p>
      <ul className="grid max-w-[720px] grid-cols-2 gap-3 md:grid-cols-3">
        {images.map((image, index) => (
          <PhotoTile
            key={image.id}
            image={image}
            index={index}
            total={images.length}
            onMove={(step) => onMove(index, step)}
            onCover={() => onCover(index)}
            onDelete={() => onDelete(image)}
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
              onAdd([...event.dataTransfer.files].filter((file) => ACCEPTED.includes(file.type)));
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
            onChange={(event) => {
              onAdd([...(event.target.files ?? [])]);
              // Lets the owner pick the same file again.
              event.target.value = '';
            }}
          />
        </li>
      </ul>
    </div>
  );
}
