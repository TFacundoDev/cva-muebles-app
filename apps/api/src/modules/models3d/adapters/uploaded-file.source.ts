import { Injectable } from '@nestjs/common';
import { MAX_MODEL_UPLOAD_BYTES } from '@cva/shared';
import { FileStorage } from '../../../infrastructure/storage/file-storage.port.js';
import { type ModelJob, ModelProcessingError, ModelSource } from '../ports.js';

/**
 * {@link ModelSource} adapter reading user-uploaded `.glb` files from storage.
 *
 * @remarks
 * Handles `upload`, `scan`, and `custom` source kinds identically.
 */
@Injectable()
export class UploadedFileSource extends ModelSource {
  readonly kinds = ['upload', 'scan', 'custom'] as const;

  constructor(private readonly storage: FileStorage) {
    super();
  }

  /**
   * Validates the uploaded file's presence and size, then reads its bytes from storage.
   *
   * @param job - Model job descriptor containing `originalPath`.
   * @returns Raw `.glb` binary buffer.
   * @throws `ModelProcessingError` if the file is missing or exceeds `MAX_MODEL_UPLOAD_BYTES`.
   */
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
