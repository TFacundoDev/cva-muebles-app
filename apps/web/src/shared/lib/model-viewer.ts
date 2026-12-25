let loading: Promise<void> | null = null;

/**
 * Lazy-loads the `@google/model-viewer` 3D viewer library once on demand.
 *
 * @remarks
 * Configures the global Draco decoder path to `/draco/` before loading so compressed
 * `.glb` models decode from self-hosted assets instead of a Google CDN.
 *
 * @returns Promise that resolves when the custom element is registered.
 */
export function loadModelViewer(): Promise<void> {
  if (!loading) {
    const scope = self as unknown as { ModelViewerElement?: { dracoDecoderLocation?: string } };
    scope.ModelViewerElement = { ...scope.ModelViewerElement, dracoDecoderLocation: '/draco/' };
    loading = import('@google/model-viewer').then(() => undefined);
  }
  return loading;
}
