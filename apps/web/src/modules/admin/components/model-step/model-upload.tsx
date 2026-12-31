'use client';

import { useRef, useState } from 'react';
import { Icon } from '@/shared/ui/ui';

/**
 * Picker and drop target for the product's `.glb` file.
 *
 * @returns Upload section.
 */
export function ModelUpload({
  hasExistingModel,
  working,
  progress,
  onUpload,
}: {
  /** Whether the product already has a published `.glb` model. */
  hasExistingModel: boolean;
  /** Whether the API is still processing a model. */
  working: boolean;
  /** Upload progress message, or `null` when idle. */
  progress: string | null;
  onUpload(file: File | undefined): void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const busy = working || progress !== null;

  return (
    <section className="card flex min-w-0 flex-col gap-4 p-4 md:p-5">
      <h2 className="text-[19px]">{hasExistingModel ? 'Reemplazar el modelo' : 'Cargar el modelo'}</h2>
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!busy) onUpload(event.dataTransfer.files[0]);
        }}
        className={`flex min-h-40 w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed p-4 text-center hover:border-acc disabled:cursor-default disabled:opacity-60 ${
          dragging ? 'border-acc bg-tint' : 'border-line bg-white'
        }`}
      >
        <Icon name="cube" size={30} className="text-acc" />
        <span className="font-semibold">{progress ?? 'Subir archivo .glb'}</span>
        <span className="text-[13px] text-muted">Hasta 100 MB</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".glb,model/gltf-binary"
        className="sr-only"
        tabIndex={-1}
        disabled={busy}
        aria-label="Elegir archivo .glb"
        onChange={(event) => {
          onUpload(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
    </section>
  );
}
