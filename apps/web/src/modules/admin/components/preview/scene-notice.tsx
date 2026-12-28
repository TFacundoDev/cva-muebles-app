import type { PreviewScene, SceneReason } from '@/modules/preview/protocol';

/**
 * One line explaining why the product is missing from a scene, with a way to fix it
 * when marking it as featured helps.
 *
 * @returns Notice line.
 */
export function SceneNotice({
  scene,
  reason,
  onFeature,
}: {
  scene: PreviewScene;
  reason: SceneReason;
  /** Turns the "Destacado" switch on. */
  onFeature(): void;
}) {
  const text = {
    'not-featured': `Marcalo como destacado para que salga en ${scene === 'portada' ? 'la portada' : 'Destacados'}.`,
    'crowded-featured': 'Hay otros destacados antes que este.',
    'crowded-new': 'Hay muebles más nuevos antes que este.',
    'next-page': 'Aparece en las páginas siguientes del catálogo.',
  }[reason];
  const canFeature = reason === 'not-featured' || reason === 'crowded-new';

  return (
    <p role="status" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[13px] text-muted">
      <span>{text}</span>
      {canFeature && (
        <button type="button" onClick={onFeature} className="min-h-11 cursor-pointer font-semibold text-acc underline">
          Destacar
        </button>
      )}
    </p>
  );
}
