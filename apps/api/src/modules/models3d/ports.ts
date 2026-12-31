import type { ModelSourceKind } from '@cva/shared';

/** Descriptor providing the source inputs needed to obtain a raw 3D model. */
export interface ModelJob {
  productId: string;
  source: ModelSourceKind;
  originalPath: string | null;
  sourceImages: string[];
}

/**
 * Port for obtaining raw `.glb` bytes from a specific model source.
 *
 * @remarks
 * Each adapter handles one or more {@link ModelSourceKind} values before the
 * shared {@link ModelProcessor} optimization pipeline runs.
 */
export abstract class ModelSource {
  /** Source kinds supported by this adapter. */
  abstract readonly kinds: readonly ModelSourceKind[];

  /**
   * Fetches or generates the raw `.glb` model buffer for a job.
   *
   * @param job - Model job descriptor.
   * @returns Raw `.glb` binary buffer.
   */
  abstract fetchOriginal(job: ModelJob): Promise<Buffer>;
}

/** Image payload passed to an {@link AiModelProvider}. */
export interface AiInputImage {
  data: Buffer;
  contentType: string;
}

/**
 * Port for generating a 3D `.glb` model from product reference photos.
 */
export abstract class AiModelProvider {
  /** Whether an AI generation provider is configured and ready. */
  abstract readonly enabled: boolean;

  /**
   * Generates a `.glb` model from one or more reference images.
   *
   * @remarks
   * Remote AI generation may take several minutes to complete.
   *
   * @param images - Reference image buffers and MIME types.
   * @returns Generated `.glb` binary buffer.
   */
  abstract generateFromImages(images: AiInputImage[]): Promise<Buffer>;
}

/** NestJS injection token for the registered {@link ModelSource} adapters. */
export const MODEL_SOURCE_ADAPTERS = Symbol('MODEL_SOURCE_ADAPTERS');

/** Operational error carrying a user-facing message for the admin panel. */
export class ModelProcessingError extends Error {}
