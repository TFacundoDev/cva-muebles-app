let loading: Promise<void> | null = null;

/**
 * Lazy-loads the 3D viewer library (heavy bundle, so it is only fetched when needed).
 *
 * Configures it beforehand to use our self-hosted Draco decoder at /draco/ instead
 * of fetching from a Google CDN. The library reads this global setting when the
 * first viewer element is created.
 */
export function loadModelViewer(): Promise<void> {
  if (!loading) {
    const scope = self as unknown as { ModelViewerElement?: { dracoDecoderLocation?: string } };
    scope.ModelViewerElement = { ...scope.ModelViewerElement, dracoDecoderLocation: '/draco/' };
    loading = import('@google/model-viewer').then(() => undefined);
  }
  return loading;
}
