'use client';

import type { ImageDto, ModelPublicDto } from '@cva/shared';
import { formatBytes } from '@cva/shared';
import Image from 'next/image';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { loadModelViewer } from '@/shared/lib/model-viewer';
import { ModelParts } from '@/shared/ui/model-parts';
import { Icon } from '@/shared/ui/ui';
import type { ModelViewerElement } from '@/types/model-viewer';

// The product page has two pieces that need to coordinate: the viewer (left column)
// and the "Ver en mi casa" button (right column). They share this context.

interface ViewerContextValue {
  model: ModelPublicDto | null;
  show3d: boolean;
  setShow3d(value: boolean): void;
  register(element: ModelViewerElement | null): void;
  /** Opens the viewer and waits for the model to finish loading. */
  prepare(): Promise<boolean>;
  /** Launches augmented reality. Returns a message if the device does not support it. */
  activateAr(): string | null;
  isLoaded(): boolean;
}

const ViewerContext = createContext<ViewerContextValue | null>(null);

function useViewer(): ViewerContextValue {
  const value = useContext(ViewerContext);
  if (!value) throw new Error('Falta <ViewerProvider>');
  return value;
}

function waitFor(condition: () => boolean, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const started = Date.now();
    const tick = () => {
      if (condition()) return resolve(true);
      if (Date.now() - started > timeoutMs) return resolve(false);
      setTimeout(tick, 150);
    };
    tick();
  });
}

/**
 * Coordinates 3D viewer state and AR activation between {@link ProductStage} and {@link ArButton}.
 *
 * @param props - Component properties.
 * @returns Context provider wrapping product detail columns.
 */
export function ViewerProvider({
  model,
  children,
}: {
  /** Published 3D model metadata, or `null` when the product has no 3D model. */
  model: ModelPublicDto | null;
  children: ReactNode;
}) {
  const [show3d, setShow3d] = useState(false);
  const elementRef = useRef<ModelViewerElement | null>(null);

  const register = useCallback((element: ModelViewerElement | null) => {
    elementRef.current = element;
  }, []);

  const isLoaded = useCallback(() => !!elementRef.current?.loaded, []);

  const prepare = useCallback(async (): Promise<boolean> => {
    setShow3d(true);
    // The model starts downloading now: wait until it is ready.
    return waitFor(() => !!elementRef.current?.loaded, 45_000);
  }, []);

  const activateAr = useCallback((): string | null => {
    const element = elementRef.current;
    if (!element?.loaded) return 'El modelo todavía no terminó de cargar.';
    if (!element.canActivateAR) {
      return 'Este dispositivo no puede mostrar realidad aumentada. Abrí esta página desde un celular: Chrome en Android o Safari en iPhone.';
    }
    void element.activateAR();
    return null;
  }, []);

  const value = useMemo(
    () => ({ model, show3d, setShow3d, register, prepare, activateAr, isLoaded }),
    [model, show3d, register, prepare, activateAr, isLoaded],
  );
  return <ViewerContext.Provider value={value}>{children}</ViewerContext.Provider>;
}

/**
 * Product media stage showing product photos and, when available, an interactive lazy-loaded 3D model viewer.
 *
 * @param props - Component properties.
 * @returns Interactive photo gallery and 3D stage with thumbnail selector.
 */
export function ProductStage({
  name,
  images,
}: {
  /** Product display name used for image and 3D model alt text. */
  name: string;
  images: ImageDto[];
}) {
  const { model, show3d, setShow3d, register } = useViewer();
  const [photo, setPhoto] = useState(0);
  const [libraryReady, setLibraryReady] = useState(false);
  const [viewer, setViewer] = useState<ModelViewerElement | null>(null);
  const attach = useCallback(
    (element: ModelViewerElement | null) => {
      register(element);
      setViewer(element);
    },
    [register],
  );
  const poster = model?.posterUrl ?? images[0]?.url;
  // The photo list can shrink under a mounted stage (editor preview).
  const current = Math.max(0, Math.min(photo, images.length - 1));
  const track = useRef<HTMLDivElement>(null);

  const scrollToPhoto = (index: number) => {
    const element = track.current;
    if (element) element.scrollLeft = index * element.clientWidth;
  };

  // The track is unmounted while the 3D view is shown: restore its position when it comes back.
  // biome-ignore lint/correctness/useExhaustiveDependencies: swiping already moves the track.
  useLayoutEffect(() => {
    if (!show3d) scrollToPhoto(current);
  }, [show3d]);

  // The viewer library is heavy: only load it when someone requests the 3D view.
  useEffect(() => {
    if (show3d && !libraryReady) {
      void loadModelViewer().then(() => setLibraryReady(true));
    }
  }, [show3d, libraryReady]);

  const thumb = (active: boolean) =>
    `relative flex h-[68px] w-[68px] flex-none cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 md:h-[84px] md:w-[84px] ${
      active ? 'border-acc' : 'border-line hover:border-muted'
    }`;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-[20px] bg-tint">
        {show3d && model ? (
          <>
            {libraryReady ? (
              <model-viewer
                ref={attach}
                src={model.glbUrl}
                poster={poster}
                alt={`Modelo 3D de ${name}`}
                ar
                ar-modes="webxr scene-viewer quick-look"
                ar-scale="fixed"
                camera-controls
                touch-action="pan-y"
                shadow-intensity="1"
                shadow-softness="0.9"
                interaction-prompt="none"
              >
                <ModelParts viewer={viewer} src={model.glbUrl} />
              </model-viewer>
            ) : (
              <span className="text-[14px] text-muted">Cargando el visor…</span>
            )}
            <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-2 rounded-full bg-ink px-3 py-1.5 text-[13px] font-semibold text-white md:left-4 md:top-4">
              <Icon name="rotate" size={16} /> Arrastrá para girar
            </span>
          </>
        ) : images.length ? (
          <>
            {/* Native scroll snapping gives the swipe gesture on phones. */}
            <div
              ref={track}
              data-testid="photo-track"
              onScroll={(event) => {
                const { scrollLeft, clientWidth } = event.currentTarget;
                if (clientWidth) setPhoto(Math.round(scrollLeft / clientWidth));
              }}
              className="absolute inset-0 flex snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {images.map((image, index) => (
                <div key={image.id} className="relative h-full w-full flex-none snap-center snap-always">
                  {/* Contained: filling the frame would crop the tops of tall furniture. */}
                  <Image
                    src={image.url}
                    alt={index === 0 ? name : `${name}, foto ${index + 1}`}
                    fill
                    loading={index === 0 ? 'eager' : 'lazy'}
                    fetchPriority={index === 0 ? 'high' : undefined}
                    sizes="(max-width: 1024px) 100vw, 56vw"
                    className="object-contain"
                  />
                </div>
              ))}
            </div>
            {images.length > 1 && (
              <p
                aria-live="polite"
                className="pointer-events-none absolute right-3 top-3 rounded-full bg-ink/75 px-2.5 py-1 text-[13px] font-semibold tabular-nums text-white"
              >
                <span aria-hidden="true">
                  {current + 1} / {images.length}
                </span>
                <span className="sr-only">
                  Foto {current + 1} de {images.length}
                </span>
              </p>
            )}
          </>
        ) : poster ? (
          <span className="relative block h-[76%] w-[76%]">
            <Image
              src={poster}
              alt={name}
              fill
              loading="eager"
              sizes="(max-width: 1024px) 76vw, 44vw"
              className="object-contain"
            />
          </span>
        ) : (
          <Icon name="photo" size={48} className="text-line" />
        )}

        {model && !show3d && (
          <button
            type="button"
            onClick={() => setShow3d(true)}
            className="btn absolute bottom-3 left-1/2 min-h-11 -translate-x-1/2 whitespace-nowrap border-ink bg-ink text-white hover:bg-acc hover:border-acc md:bottom-4"
          >
            <Icon name="cube" size={18} /> Ver en 3D
            {model.sizeBytes ? <span className="text-[12px] opacity-70">({formatBytes(model.sizeBytes)})</span> : null}
          </button>
        )}
      </div>

      {(images.length > 1 || model) && (
        <div className="flex gap-2.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {images.map((image, index) => (
            <button
              key={image.id}
              type="button"
              onClick={() => {
                setPhoto(index);
                setShow3d(false);
                scrollToPhoto(index);
              }}
              aria-label={`Ver foto ${index + 1}`}
              aria-pressed={!show3d && current === index}
              className={`${thumb(!show3d && current === index)} bg-tint -outline-offset-2`}
            >
              <Image src={image.url} alt="" fill sizes="84px" className="object-cover" />
            </button>
          ))}
          {model && (
            <button
              type="button"
              onClick={() => setShow3d(true)}
              aria-label="Ver el modelo 3D"
              aria-pressed={show3d}
              className={`${thumb(show3d)} bg-white text-muted -outline-offset-2 ${show3d ? '' : 'border-dashed'}`}
            >
              <Icon name="cube" size={26} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Augmented-reality trigger button ("Ver en mi casa") that opens the device camera with real-scale placement.
 *
 * @remarks
 * Browsers require a direct user gesture to open the camera. When the 3D model is not yet loaded,
 * the first tap downloads it and the second tap activates AR.
 *
 * @returns AR button with device/browser guidance, or `null` if the product has no 3D model.
 */
export function ArButton() {
  const { model, prepare, activateAr, isLoaded } = useViewer();
  const [phase, setPhase] = useState<'idle' | 'loading' | 'ready'>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const [inAppBrowser, setInAppBrowser] = useState(false);

  // Instagram, Facebook, and TikTok open links in an in-app browser that blocks camera access.
  useEffect(() => {
    setInAppBrowser(/Instagram|FBAN|FBAV|FB_IAB|TikTok|Line\//i.test(navigator.userAgent));
  }, []);

  if (!model) return null;

  async function handleClick() {
    setMessage(null);
    if (isLoaded()) {
      setMessage(activateAr());
      return;
    }
    setPhase('loading');
    const loaded = await prepare();
    if (!loaded) {
      setPhase('idle');
      setMessage('El modelo tardó demasiado en cargar. Probá de nuevo con mejor conexión.');
      return;
    }
    setPhase('ready');
    setMessage('El modelo ya está listo. Tocá de nuevo para abrir la cámara.');
  }

  const label =
    phase === 'loading' ? 'Preparando el modelo…' : phase === 'ready' ? 'Abrir la cámara' : 'Ver en mi casa (AR)';

  return (
    <div className="flex w-full flex-col gap-2">
      <button
        type="button"
        disabled={phase === 'loading'}
        onClick={() => void handleClick()}
        className="btn btn-outline min-h-11 w-full"
      >
        <Icon name="home" size={18} /> {label}
      </button>
      {inAppBrowser && (
        <p className="text-[13px] text-muted">
          Para verlo en tu casa, abrí este link en tu navegador: tocá los tres puntos y elegí “Abrir en el
          navegador”.
        </p>
      )}
      {message && (
        <p role="status" className="text-[13px] text-muted">
          {message}
        </p>
      )}
    </div>
  );
}
