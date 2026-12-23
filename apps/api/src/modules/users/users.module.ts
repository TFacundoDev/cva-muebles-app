import { Global, Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module.js';
import { UsersController } from './users.controller.js';
import { UsersRepository } from './users.repository.js';
import { UsersService } from './users.service.js';

// La pantalla de usuarios del panel vive en el módulo gallery (AdminUsersController),
// porque muestra cuántas fotos subió cada persona.
// Global: los guards de login lo necesitan desde cualquier módulo.
@Global()
@Module({
  imports: [MediaModule],
  controllers: [UsersController],
  providers: [UsersRepository, UsersService],
  exports: [UsersService],
})
export class UsersModule {}
