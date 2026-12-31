import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AllExceptionsFilter } from './common/all-exceptions.filter.js';
import { ConfigModule } from './config/app-config.js';
import { DatabaseModule } from './infrastructure/database/prisma.service.js';
import { JobsModule } from './infrastructure/jobs/jobs.module.js';
import { StorageModule } from './infrastructure/storage/storage.module.js';
import { WebCacheModule } from './infrastructure/web-cache/web-cache.service.js';
import { AccountModule } from './modules/account/account.module.js';
import { AdminUsersModule } from './modules/admin-users/admin-users.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CategoriesModule } from './modules/categories/categories.module.js';
import { FavoritesModule } from './modules/favorites/favorites.module.js';
import { GalleryModule } from './modules/gallery/gallery.module.js';
import { MediaModule } from './modules/media/media.module.js';
import { Models3dModule } from './modules/models3d/models3d.module.js';
import { ProductsModule } from './modules/products/products.module.js';
import { StoreModule } from './modules/store/store.module.js';
import { UsersModule } from './modules/users/users.module.js';

/**
 * Hybrid three-layer architecture:
 *  1. Feature modules (modules/ directory).
 *  2. Layers inside each module: controller -> service -> repository.
 *  3. Ports and adapters only at external boundaries
 *     (FileStorage, TokenVerifier, ModelSource, and AiModelProvider).
 *
 * Dependency graph (acyclic):
 *   admin-users -> account, favorites, gallery -> products -> categories, media, models3d -> media
 */
@Module({
  imports: [
    // Shared infrastructure
    ConfigModule,
    DatabaseModule,
    StorageModule,
    WebCacheModule,
    ScheduleModule.forRoot(),
    // Global rate limit: 300 requests/min per IP. Public catalog reads are
    // excluded (requested by the web server, always from the same IP), and
    // uploads have their own lower limit.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
    // Business modules
    UsersModule,
    AuthModule,
    StoreModule,
    CategoriesModule,
    MediaModule,
    Models3dModule,
    ProductsModule,
    FavoritesModule,
    GalleryModule,
    AccountModule,
    AdminUsersModule,
    JobsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
