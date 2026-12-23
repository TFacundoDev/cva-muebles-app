import { Controller, Delete, Get, Param, Put, UseGuards } from '@nestjs/common';
import type { FavoritesListDto, MeDto } from '@cva/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard.js';
import { FavoritesService } from './favorites.service.js';

@Controller('me/favorites')
@UseGuards(AuthGuard)
export class FavoritesController {
  constructor(private readonly service: FavoritesService) {}

  @Get()
  list(@CurrentUser() user: MeDto): Promise<FavoritesListDto> {
    return this.service.list(user.id);
  }

  @Put(':productId')
  add(
    @CurrentUser() user: MeDto,
    @Param('productId') productId: string,
  ): Promise<{ ok: true; productId: string }> {
    return this.service.add(user.id, productId);
  }

  @Delete(':productId')
  remove(
    @CurrentUser() user: MeDto,
    @Param('productId') productId: string,
  ): Promise<{ ok: true; productId: string }> {
    return this.service.remove(user.id, productId);
  }
}
