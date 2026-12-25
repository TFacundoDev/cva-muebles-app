import { Injectable } from '@nestjs/common';
import { FileStorage } from '../../../infrastructure/storage/file-storage.port.js';
import { AiModelProvider, type ModelJob, ModelProcessingError, ModelSource } from '../ports.js';

/**
 * {@link ModelSource} adapter that generates a raw `.glb` model from product photos via {@link AiModelProvider}.
 */
@Injectable()
export class AiPhotosSource extends ModelSource {
  readonly kinds = ['ai'] as const;

  constructor(
    private readonly storage: FileStorage,
    private readonly provider: AiModelProvider,
  ) {
    super();
  }

  /**
   * Reads stored WebP reference photos and delegates 3D generation to the configured AI provider.
   *
   * @param job - Model job descriptor containing `sourceImages` keys.
   * @returns Raw `.glb` binary buffer returned by the AI provider.
   * @throws `ModelProcessingError` if AI generation is disabled or no reference images were provided.
   */
  async fetchOriginal(job: ModelJob): Promise<Buffer> {
    if (!this.provider.enabled) {
      throw new ModelProcessingError('La generación con IA no está configurada.');
    }
    if (job.sourceImages.length === 0) {
      throw new ModelProcessingError('Faltan las fotos para generar el modelo.');
    }
    const images = await Promise.all(
      job.sourceImages.map(async (key) => ({
        data: await this.storage.read(key),
        contentType: 'image/webp',
      })),
    );
    return this.provider.generateFromImages(images);
  }
}
