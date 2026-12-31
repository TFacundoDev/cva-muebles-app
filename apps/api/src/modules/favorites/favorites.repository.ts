import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';

/** Repository encapsulating Prisma persistence for user favorites. */
@Injectable()
export class FavoritesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Lists a user's favorited product IDs ordered from newest to oldest.
   *
   * @param userId - Authenticated user ID.
   * @returns Ordered array of favorited product IDs.
   */
  async listProductIdsByUser(userId: string): Promise<string[]> {
    const rows = await this.prisma.favorite.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { productId: true },
    });
    return rows.map((row) => row.productId);
  }

  /**
   * Idempotently saves a product favorite for a user.
   *
   * @param userId - Authenticated user ID.
   * @param productId - Product ID to favorite.
   */
  async upsert(userId: string, productId: string): Promise<void> {
    await this.prisma.favorite.upsert({
      where: { userId_productId: { userId, productId } },
      create: { userId, productId },
      update: {},
    });
  }

  /**
   * Deletes a product favorite for a user if present.
   *
   * @param userId - Authenticated user ID.
   * @param productId - Product ID to unfavorite.
   */
  async remove(userId: string, productId: string): Promise<void> {
    await this.prisma.favorite.deleteMany({
      where: { userId, productId },
    });
  }
}
