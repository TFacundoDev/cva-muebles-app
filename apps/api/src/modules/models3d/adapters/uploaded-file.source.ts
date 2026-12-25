import { Injectable } from '@nestjs/common';
import { MAX_MODEL_UPLOAD_BYTES } from '@cva/shared';
import { FileStorage } from '../../../infrastructure/storage/file-storage.port.js';
import { type ModelJob, ModelProcessingError, ModelSource } from '../ports.js';

/**
 * ADAPTER: the model is an uploaded .glb file.
 * Handles three sources that arrive identically: a pre-made file,
 * a mobile scan export, and a custom-modeled file.
 */
@Injectable()
export class UploadedFileSource extends ModelSource {
  readonly kinds = ['upload', 'scan', 'custom'] as const;

  constructor(private readonly storage: FileStorage) {
    super();
  }

  async fetchOriginal(job: ModelJob): Promise<Buffer> {
    if (!job.originalPath) throw new ModelProcessingError('No se encontró el archivo subido.');
    const info = await this.storage.stat(job.originalPath);
    if (!info) throw new ModelProcessingError('No se encontró el archivo subido. Volvé a subirlo.');
    if (info.size > MAX_MODEL_UPLOAD_BYTES) {
      throw new ModelProcessingError('El archivo pesa demasiado. El máximo es 100 MB.');
    }
    return this.storage.read(job.originalPath);
  }
}
