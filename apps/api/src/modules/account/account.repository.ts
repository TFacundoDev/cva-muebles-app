import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';

export interface DeletedUserFiles {
  avatarPath: string | null;
  imagePaths: string[];
}

/**
 * Sole exception to "each module owns its own tables": account deletion must
 * be all-or-nothing, so all three tables are updated in a single transaction.
 * Never touches products or the catalog, even for an owner account.
 */
@Injectable()
export class AccountRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Deletes the user's rows and returns the storage keys left orphaned. */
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
