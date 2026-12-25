import { Global, Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module.js';
import { UsersController } from './users.controller.js';
import { UsersRepository } from './users.repository.js';
import { UsersService } from './users.service.js';

/**
 * Global user profile module used by auth guards across the application.
 *
 * @remarks
 * The read-only admin users listing lives in `GalleryModule`
 * (`AdminUsersController`) because it aggregates each user's uploaded photo count.
 */
@Global()
@Module({
  imports: [MediaModule],
  controllers: [UsersController],
  providers: [UsersRepository, UsersService],
  exports: [UsersService],
})
export class UsersModule {}
