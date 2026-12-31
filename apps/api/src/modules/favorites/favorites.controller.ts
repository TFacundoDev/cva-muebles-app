import { Controller, Delete, Get, Param, Put, UseGuards } from '@nestjs/common';
import type { FavoritesListDto, MeDto } from '@cva/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard.js';
import { FavoritesService } from './favorites.service.js';

/** Controller managing the authenticated customer's favorite products. */
@Controller('me/favorites')
@UseGuards(AuthGuard)
export class FavoritesController {
  constructor(private readonly service: FavoritesService) {}

  /**
   * Lists the authenticated user's favorited published products.
   *
   * @param user - Authenticated user.
   * @returns Ordered favorite product IDs and summaries.
   */
  @Get()
  list(@CurrentUser() user: MeDto): Promise<FavoritesListDto> {
    return this.service.list(user.id);
  }

  /**
   * Marks a published product as a favorite for the authenticated user.
   *
   * @param user - Authenticated user.
   * @param productId - Target product ID.
   * @returns Confirmation with the favorited product ID.
   */
  @Put(':productId')
  add(
    @CurrentUser() user: MeDto,
    @Param('productId') productId: string,
  ): Promise<{ ok: true; productId: string }> {
    return this.service.add(user.id, productId);
  }

  /**
   * Removes a product from the authenticated user's favorites.
   *
   * @param user - Authenticated user.
   * @param productId - Target product ID.
   * @returns Confirmation with the removed product ID.
   */
  @Delete(':productId')
  remove(
    @CurrentUser() user: MeDto,
    @Param('productId') productId: string,
  ): Promise<{ ok: true; productId: string }> {
    return this.service.remove(user.id, productId);
  }
}
