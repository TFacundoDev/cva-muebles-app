import { Module } from '@nestjs/common';
import { AppConfig } from '../../config/app-config.js';
import { MediaModule } from '../media/media.module.js';
import { AiPhotosSource } from './adapters/ai-photos.source.js';
import { DisabledAiProvider, MeshyProvider } from './adapters/meshy.provider.js';
import { UploadedFileSource } from './adapters/uploaded-file.source.js';
import { ModelProcessor } from './model-processor.js';
import { Models3dRepository, Models3dService } from './models3d.service.js';
import { AiModelProvider, MODEL_SOURCE_ADAPTERS, type ModelSource } from './ports.js';

/**
 * 3D model processing and generation module.
 *
 * @remarks
 * The `/admin/products/:id/model` endpoints live in `ProductsModule`
 * (`ProductModelsController`) because they require product dimensions, keeping
 * `Models3dModule` decoupled from `ProductsModule` to prevent circular dependencies.
 */
@Module({
  imports: [MediaModule],
  providers: [
    Models3dRepository,
    Models3dService,
    ModelProcessor,
    UploadedFileSource,
    AiPhotosSource,
    {
      // AI provider bound to the port according to .env.
      provide: AiModelProvider,
      inject: [AppConfig],
      useFactory: ({ env }: AppConfig): AiModelProvider =>
        env.AI_PROVIDER === 'meshy' ? new MeshyProvider(env.MESHY_API_KEY) : new DisabledAiProvider(),
    },
    {
      // All available model sources. To add one, register it here.
      provide: MODEL_SOURCE_ADAPTERS,
      inject: [UploadedFileSource, AiPhotosSource],
      useFactory: (...adapters: ModelSource[]): ModelSource[] => adapters,
    },
  ],
  exports: [Models3dService],
})
export class Models3dModule {}
