'use client';

import {
  IMAGE_CONTENT_TYPES,
  MAX_AI_IMAGES,
  type ModelSourceKind,
} from '@cva/shared';
import { Icon, Notice } from '@/shared/ui/ui';

const TABS: { id: ModelSourceKind; label: string }[] = [
  { id: 'upload', label: 'Subir archivo' },
  { id: 'scan', label: 'Escanear con el celular' },
  { id: 'ai', label: 'Generar desde fotos' },
  { id: 'custom', label: 'Modelado a medida' },
];

/**
 * Source selector and panels for uploading or replacing the 3D model.
 *
 * @returns Tabbed section for direct upload, mobile scan, AI generation, or custom modeling.
 */
export function ModelSourceTabs({
  hasExistingModel,
  tab,
  selectTab,
  aiEnabled,
  aiFiles,
  selectAiFiles,
  working,
  progress,
  onUploadModel,
  onGenerateWithAi,
}: {
  /** Whether the product already has a published `.glb` model. */
  hasExistingModel: boolean;
  /** Currently selected model source tab. */
  tab: ModelSourceKind;
  /** Updates the active model source tab. */
  selectTab(tab: ModelSourceKind): void;
  /** Whether server-side AI 3D model generation is configured and enabled. */
  aiEnabled: boolean;
  /** Reference photos selected for AI 3D generation. */
  aiFiles: File[];
  /** Handles file selection for AI reference images. */
  selectAiFiles(files: FileList | null): void;
  /** Whether a model processing or AI generation job is currently running. */
  working: boolean;
  /** Human-readable upload or processing progress message, or `null` when idle. */
  progress: string | null;
  /** Uploads a `.glb` file for the specified model source kind. */
  onUploadModel(file: File | undefined, source: ModelSourceKind): void | Promise<void>;
  /** Triggers AI 3D model generation using the selected reference photos. */
  onGenerateWithAi(): void | Promise<void>;
}) {
  const picker = (source: ModelSourceKind, label: string) => (
    <label className={`btn btn-primary w-full sm:w-auto sm:self-start ${working || progress ? 'pointer-events-none opacity-50' : ''}`}>
      <Icon name="up" size={18} /> {progress ?? label}
      <input
        type="file"
        accept=".glb,model/gltf-binary"
        className="sr-only"
        disabled={working || !!progress}
        onChange={(event) => {
          void onUploadModel(event.target.files?.[0], source);
          event.target.value = '';
        }}
      />
    </label>
  );

  return (
    <section className="card flex min-w-0 flex-col gap-4 p-4 md:p-5">
      <h2 className="text-[19px]">{hasExistingModel ? 'Reemplazar el modelo' : 'Cargar el modelo'}</h2>
      <div className="hscroll" role="tablist" aria-label="Origen del modelo">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => selectTab(item.id)}
            className={`pill ${tab === item.id ? 'pill-active' : ''}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="flex max-w-[680px] flex-col gap-4 text-[15px]">
        {tab === 'upload' && (
          <>
            <p className="text-muted">Si ya tenés el modelo en un archivo .glb, subilo directo. Hasta 100 MB.</p>
            {picker('upload', 'Elegir archivo .glb')}
          </>
        )}

        {tab === 'scan' && (
          <>
            <p className="text-muted">
              Con una app de escaneo sacás el modelo del mueble real, con su veta y su color. Sirven Polycam,
              Scaniverse o KIRI Engine.
            </p>
            <ol className="flex list-decimal flex-col gap-2 pl-5">
              <li>Poné el mueble en un lugar con luz pareja y espacio para caminar alrededor.</li>
              <li>En la app, elegí el modo de escaneo de objetos y rodealo despacio: una vuelta a media altura, otra desde arriba y otra desde abajo.</li>
              <li>Recortá el piso y lo que haya quedado alrededor.</li>
              <li>Exportá en formato <b className="font-medium">GLB</b> y pasá el archivo a este dispositivo.</li>
              <li>Subilo acá. Las medidas del paso 1 corrigen el tamaño.</li>
            </ol>
            {picker('scan', 'Subir el escaneo .glb')}
          </>
        )}

        {tab === 'ai' &&
          (aiEnabled ? (
            <>
              <p className="text-muted">
                Subí de 1 a {MAX_AI_IMAGES} fotos del mueble entero, de distintos lados y con fondo liso. Un servicio
                de IA arma el modelo. El resultado puede inventar detalles: revisalo antes de publicar.
              </p>
              <Notice>Cada generación consume créditos pagos del servicio de IA. Se lanza solo cuando tocás el botón.</Notice>
              <label className="btn btn-outline w-full sm:w-auto sm:self-start">
                <Icon name="photo" size={18} />
                {aiFiles.length ? `${aiFiles.length} ${aiFiles.length === 1 ? 'foto elegida' : 'fotos elegidas'}` : 'Elegir fotos'}
                <input
                  type="file"
                  multiple
                  accept={IMAGE_CONTENT_TYPES.join(',')}
                  className="sr-only"
                  onChange={(event) => selectAiFiles(event.target.files)}
                />
              </label>
              <button
                type="button"
                disabled={aiFiles.length === 0 || working || !!progress}
                onClick={() => void onGenerateWithAi()}
                className="btn btn-primary w-full sm:w-auto sm:self-start"
              >
                {progress ?? 'Generar modelo con IA'}
              </button>
            </>
          ) : (
            <Notice>
              La generación con IA no está activada. Para usarla hay que contratar un servicio (Meshy) y cargar su
              clave en la configuración de la API (AI_PROVIDER y MESHY_API_KEY).
            </Notice>
          ))}

        {tab === 'custom' && (
          <>
            <p className="text-muted">
              Si alguien modeló el mueble por encargo (en Blender u otro programa), pedile el archivo en formato
              GLB, con el eje Y hacia arriba, y subilo acá. Es la opción con medidas más exactas.
            </p>
            {picker('custom', 'Subir el modelo .glb')}
          </>
        )}
      </div>
    </section>
  );
}
