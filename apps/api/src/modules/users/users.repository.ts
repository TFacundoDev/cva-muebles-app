import { Injectable } from '@nestjs/common';
import type { Role } from '@cva/shared';
import type { Profile } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';

/** Repository encapsulating Prisma persistence for user profiles. */
@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Finds a user profile by user ID.
   *
   * @param userId - Auth provider user ID.
   * @returns Matching profile record, or `null` if not found.
   */
  findById(userId: string): Promise<Profile | null> {
    return this.prisma.profile.findUnique({ where: { userId } });
  }

  /**
   * Batch-loads user profiles for multiple user IDs.
   *
   * @param userIds - Array of user IDs.
   * @returns Matching profile records.
   */
  findByIds(userIds: string[]): Promise<Profile[]> {
    return this.prisma.profile.findMany({ where: { userId: { in: userIds } } });
  }

  /**
   * Lists up to 500 most recently created user profiles.
   *
   * @returns Ordered profile records.
   */
  list(): Promise<Profile[]> {
    return this.prisma.profile.findMany({ orderBy: { createdAt: 'desc' }, take: 500 });
  }

  /**
   * Creates a user profile if missing or updates its email and role.
   *
   * @param data - Profile fields to create or synchronize.
   * @returns Upserted profile record.
   */
  upsert(data: { userId: string; email: string; displayName: string; role: Role }): Promise<Profile> {
    return this.prisma.profile.upsert({
      where: { userId: data.userId },
      create: data,
      update: { email: data.email, role: data.role },
    });
  }

  /**
   * Creates a profile, failing when the ID is already taken.
   *
   * @param data - Profile fields.
   * @returns Created profile record.
   * @throws Prisma `P2002` error when the ID already exists.
   */
  create(data: { userId: string; email: string; displayName: string; role: Role }): Promise<Profile> {
    return this.prisma.profile.create({ data });
  }

  /**
   * Finds a user profile by email.
   *
   * @param email - Lowercase email address.
   * @returns Matching profile record, or `null` if not found.
   */
  findByEmail(email: string): Promise<Profile | null> {
    return this.prisma.profile.findFirst({ where: { email } });
  }

  /**
   * Updates the given fields of a profile, including its ID.
   *
   * @param userId - Current user ID.
   * @param data - Fields to change.
   * @returns Whether the profile existed.
   */
  async change(
    userId: string,
    data: Partial<Pick<Profile, 'userId' | 'email' | 'displayName' | 'role' | 'createdAt'>>,
  ): Promise<boolean> {
    // updateMany: if two requests race for the same row, the second one finds nothing instead of failing.
    const { count } = await this.prisma.profile.updateMany({ where: { userId }, data });
    return count > 0;
  }

  /**
   * Updates a user's display name.
   *
   * @param userId - Auth provider user ID.
   * @param displayName - New display name.
   * @returns Updated profile record.
   */
  updateDisplayName(userId: string, displayName: string): Promise<Profile> {
    return this.prisma.profile.update({
      where: { userId },
      data: { displayName },
    });
  }

  /**
   * Updates or clears a user's avatar storage key.
   *
   * @param userId - Auth provider user ID.
   * @param avatarPath - Public storage key, or `null` to clear.
   * @returns Updated profile record.
   */
  updateAvatarPath(userId: string, avatarPath: string | null): Promise<Profile> {
    return this.prisma.profile.update({
      where: { userId },
      data: { avatarPath },
    });
  }
}
