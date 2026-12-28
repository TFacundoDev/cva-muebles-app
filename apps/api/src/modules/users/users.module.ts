import { Global, Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module.js';
import { UsersController } from './users.controller.js';
import { UsersRepository } from './users.repository.js';
import { UsersService } from './users.service.js';

/**
 * Global user profile module used by auth guards across the application.
 *
 * @remarks
 * The owner's user management lives in `AdminUsersModule` because it combines
 * profiles with each user's photos and favorites.
 */
@Global()
@Module({
  imports: [MediaModule],
  controllers: [UsersController],
  providers: [UsersRepository, UsersService],
  exports: [UsersService],
})
export class UsersModule {}
