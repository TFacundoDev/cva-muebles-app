import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';

export interface DeletedUserFiles {
  avatarPath: string | null;
  imagePaths: string[];
}

/**
 * Única excepción a "cada tabla la toca su módulo": borrar una cuenta tiene que
 * ser todo o nada, así que las tres tablas van en una misma transacción.
 * Nunca toca productos ni catálogo, ni siquiera si la cuenta es del dueño.
 */
@Injectable()
export class AccountRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Borra las filas de la persona y devuelve qué archivos quedaron sueltos. */
  deleteUserData(userId: string): Promise<DeletedUserFiles> {
    return this.prisma.$transaction(async (tx) => {
      const profile = await tx.profile.findUnique({ where: { userId }, select: { avatarPath: true } });
      const posts = await tx.galleryPost.findMany({ where: { userId }, select: { imagePath: true } });
      await tx.favorite.deleteMany({ where: { userId } });
      await tx.galleryPost.deleteMany({ where: { userId } });
      // deleteMany: si llegan dos pedidos juntos, el segundo no falla.
      await tx.profile.deleteMany({ where: { userId } });
      return { avatarPath: profile?.avatarPath ?? null, imagePaths: posts.map((post) => post.imagePath) };
    });
  }
}
