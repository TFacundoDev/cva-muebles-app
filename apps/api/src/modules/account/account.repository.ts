import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';

/** Storage keys orphaned when a user's database records are deleted. */
export interface DeletedUserFiles {
  avatarPath: string | null;
  imagePaths: string[];
}

/**
 * Repository handling atomic cross-table deletion of a user's store data.
 *
 * @remarks
 * Sole exception to single-table ownership: favorites, gallery posts, and profile
 * must be deleted together in one transaction. Never modifies catalog products.
 */
@Injectable()
export class AccountRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Deletes the user's favorites, gallery posts, and profile in a single transaction.
   *
   * @param userId - Authenticated user ID.
   * @returns Storage keys for the user's avatar and gallery photos to be cleaned up.
   */
  deleteUserData(userId: string): Promise<DeletedUserFiles> {
    return this.prisma.$transaction(async (tx) => {
      const profile = await tx.profile.findUnique({ where: { userId }, select: { avatarPath: true } });
      const posts = await tx.galleryPost.findMany({ where: { userId }, select: { imagePath: true } });
      await tx.favorite.deleteMany({ where: { userId } });
      await tx.galleryPost.deleteMany({ where: { userId } });
      // deleteMany: if two requests arrive concurrently, the second one does not fail.
      await tx.profile.deleteMany({ where: { userId } });
      return { avatarPath: profile?.avatarPath ?? null, imagePaths: posts.map((post) => post.imagePath) };
    });
  }
}
