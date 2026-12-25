import type { ModelSourceKind } from '@cva/shared';

/** Information needed to obtain the original file for a model. */
export interface ModelJob {
  productId: string;
  source: ModelSourceKind;
  originalPath: string | null;
  sourceImages: string[];
}

/**
 * PORT: where the 3D model comes from.
 * Each adapter knows how to obtain a "raw" .glb for one or more source kinds.
 * From there, all models go through the same processing pipeline.
 */
export abstract class ModelSource {
  abstract readonly kinds: readonly ModelSourceKind[];
  abstract fetchOriginal(job: ModelJob): Promise<Buffer>;
}

export interface AiInputImage {
  data: Buffer;
  contentType: string;
}

/**
 * PORT: generates a 3D model from photos.
 * Currently backed by a Meshy adapter; adding another provider is just another class.
 */
export abstract class AiModelProvider {
  abstract readonly enabled: boolean;
  /** Returns the generated .glb. May take several minutes. */
  abstract generateFromImages(images: AiInputImage[]): Promise<Buffer>;
}

/** Injection token for the list of ModelSource adapters. */
export const MODEL_SOURCE_ADAPTERS = Symbol('MODEL_SOURCE_ADAPTERS');

/** Error with a message intended to be displayed to the owner in the admin panel. */
export class ModelProcessingError extends Error {}
