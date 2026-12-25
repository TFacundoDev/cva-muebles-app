import { Global, Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module.js';
import { UsersController } from './users.controller.js';
import { UsersRepository } from './users.repository.js';
import { UsersService } from './users.service.js';

// The admin users screen lives in the gallery module (AdminUsersController),
// because it displays how many photos each person uploaded.
// Global: auth guards need it from any module.
@Global()
@Module({
  imports: [MediaModule],
  controllers: [UsersController],
  providers: [UsersRepository, UsersService],
  exports: [UsersService],
})
export class UsersModule {}
