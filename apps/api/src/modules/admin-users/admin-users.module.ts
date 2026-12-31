import { Module } from '@nestjs/common';
import { AccountModule } from '../account/account.module.js';
import { FavoritesModule } from '../favorites/favorites.module.js';
import { GalleryModule } from '../gallery/gallery.module.js';
import { AdminUsersController } from './admin-users.controller.js';
import { AdminUsersService } from './admin-users.service.js';

/** Owner panel user management: list, detail, add, edit, and delete. */
@Module({
  imports: [AccountModule, FavoritesModule, GalleryModule],
  controllers: [AdminUsersController],
  providers: [AdminUsersService],
})
export class AdminUsersModule {}
