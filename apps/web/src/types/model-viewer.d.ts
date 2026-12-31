import type { DetailedHTMLProps, HTMLAttributes } from 'react';

// <model-viewer> is a Google web component, not a React component:
// declare its accepted attributes for TypeScript here.
export interface ModelViewerElement extends HTMLElement {
  canActivateAR: boolean;
  loaded: boolean;
  activateAR(): Promise<void>;
  disableTap: boolean;
  /** Appended animation clips that are currently playing. */
  readonly appendedAnimations: string[];
  appendAnimation(name: string, options?: { repetitions?: number; timeScale?: number; time?: number }): void;
  pause(): void;
  /** Point returned in GLB scene coordinates, relative to the model. */
  positionAndNormalFromPoint(
    clientX: number,
    clientY: number,
  ): { position: { x: number; y: number; z: number } } | null;
  toBlob(options?: { mimeType?: string; qualityArgument?: number; idealAspect?: boolean }): Promise<Blob>;
}

type ModelViewerAttributes = DetailedHTMLProps<HTMLAttributes<ModelViewerElement>, ModelViewerElement> & {
  src?: string;
  poster?: string;
  alt?: string;
  ar?: boolean;
  'ar-modes'?: string;
  'ar-scale'?: 'auto' | 'fixed';
  'ar-placement'?: 'floor' | 'wall';
  'camera-controls'?: boolean;
  'auto-rotate'?: boolean;
  'touch-action'?: string;
  'shadow-intensity'?: string;
  'shadow-softness'?: string;
  'camera-orbit'?: string;
  'interaction-prompt'?: 'auto' | 'none';
  exposure?: string;
  loading?: 'auto' | 'lazy' | 'eager';
  reveal?: 'auto' | 'manual';
};

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': ModelViewerAttributes;
    }
  }
}
