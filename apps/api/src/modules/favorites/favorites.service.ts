import { Injectable, NotFoundException } from '@nestjs/common';
import type { FavoritesListDto } from '@cva/shared';
import { ProductsService } from '../products/products.service.js';
import { FavoritesRepository } from './favorites.repository.js';

/** Business logic service for user product favorites. */
@Injectable()
export class FavoritesService {
  constructor(
    private readonly repository: FavoritesRepository,
    private readonly products: ProductsService,
  ) {}

  /**
   * Returns a user's favorited published products while preserving favorite order.
   *
   * @param userId - Authenticated user ID.
   * @returns Favorite product IDs and published product summaries.
   */
  async list(userId: string): Promise<FavoritesListDto> {
    const orderedIds = await this.repository.listProductIdsByUser(userId);
    if (orderedIds.length === 0) return { productIds: [], items: [] };
    const summaries = await this.products.findPublishedSummariesByIds(orderedIds);
    const byId = new Map(summaries.map((item) => [item.id, item]));
    const items = orderedIds.map((id) => byId.get(id)).filter((item): item is NonNullable<typeof item> => !!item);
    return { productIds: items.map((item) => item.id), items };
  }

  /**
   * Adds a published product to a user's favorites.
   *
   * @param userId - Authenticated user ID.
   * @param productId - Product ID to favorite.
   * @returns Confirmation object containing the product ID.
   * @throws `NotFoundException` when the product does not exist or is not published.
   */
  async add(userId: string, productId: string): Promise<{ ok: true; productId: string }> {
    if (!(await this.products.isPublished(productId))) {
      throw new NotFoundException('El mueble no existe');
    }
    await this.repository.upsert(userId, productId);
    return { ok: true, productId };
  }

  /**
   * Removes a product from a user's favorites.
   *
   * @param userId - Authenticated user ID.
   * @param productId - Product ID to remove.
   * @returns Confirmation object containing the product ID.
   */
  async remove(userId: string, productId: string): Promise<{ ok: true; productId: string }> {
    await this.repository.remove(userId, productId);
    return { ok: true, productId };
  }
}
