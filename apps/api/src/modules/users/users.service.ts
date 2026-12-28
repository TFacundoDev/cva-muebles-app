import { createHash } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AvatarConfirm,
  CACHE_TAGS,
  type MeDto,
  type ProfileUpdate,
  type Role,
  type UploadRequest,
  type UploadTicketDto,
  type UserAdminDto,
  type UserCreate,
  type UserUpdate,
} from '@cva/shared';
import { AppConfig } from '../../config/app-config.js';
import type { Profile } from '../../generated/prisma/client.js';
import { FileStorage } from '../../infrastructure/storage/file-storage.port.js';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service.js';
import type { VerifiedIdentity } from '../auth/token-verifier.port.js';
import { MediaService } from '../media/media.service.js';
import { UsersRepository } from './users.repository.js';

const CACHE_MS = 60_000;
const AVATAR_SIZE = 256;
const PENDING_PREFIX = 'pending-';
const EMAIL_TAKEN = 'Ya hay un usuario con ese email';

/** Two requests for the same email can both pass the check; the primary key stops the second one. */
function rethrowDuplicate(error: unknown): never {
  if ((error as { code?: string }).code === 'P2002') throw new ConflictException(EMAIL_TAKEN);
  throw error;
}

/** Profile as the owner panel lists it, before adding data from other modules. */
export type UserRecord = Omit<UserAdminDto, 'galleryPosts'>;

/**
 * Builds the stand-in ID of a user the owner added who has not signed in yet.
 *
 * @remarks
 * Deriving it from the email makes the primary key reject duplicates.
 *
 * @param email - Lowercase email address.
 * @returns Stand-in user ID, safe for URLs and storage keys.
 */
export function pendingUserId(email: string): string {
  return `${PENDING_PREFIX}${createHash('sha256').update(email).digest('hex').slice(0, 32)}`;
}

/**
 * Service managing user profiles, role resolution, avatars, and short-lived in-memory profile caching.
 */
@Injectable()
export class UsersService {
  // Avoids hitting the DB on every authenticated request. Purely an in-memory
  // shortcut: nothing is lost if the server restarts.
  private readonly cache = new Map<string, { profile: MeDto; expires: number }>();
  // Tracks account deletions per user: an in-flight request started before
  // deletion must not write a deleted profile back into the cache.
  private readonly generations = new Map<string, number>();

  constructor(
    private readonly repository: UsersRepository,
    private readonly config: AppConfig,
    private readonly storage: FileStorage,
    private readonly media: MediaService,
    private readonly webCache: WebCacheService,
  ) {}

  /**
   * Resolves a user's authorization role from their email against `OWNER_EMAILS`.
   *
   * @param email - User email address.
   * @returns `'owner'` if listed in `OWNER_EMAILS`, otherwise `'customer'`.
   */
  roleFor(email: string): Role {
    return this.config.env.OWNER_EMAILS.includes(email.toLowerCase()) ? 'owner' : 'customer';
  }

  /**
   * Ensures a profile exists for a verified identity and keeps its email and role synchronized.
   *
   * @remarks
   * Uses a 60-second in-memory cache guarded by a deletion generation counter so
   * concurrent requests during account deletion cannot repopulate stale entries.
   * On the first sign-in, a user the owner had added by email becomes that account.
   *
   * @param identity - Verified authentication identity.
   * @returns Current user profile DTO.
   */
  async ensureProfile(identity: VerifiedIdentity): Promise<MeDto> {
    const cached = this.cache.get(identity.id);
    if (cached && cached.expires > Date.now()) return cached.profile;

    const generation = this.generations.get(identity.id) ?? 0;
    const role = this.roleFor(identity.email);
    let row = await this.repository.findById(identity.id);
    if (!row) row = await this.claimPending(identity, role);
    if (!row || row.role !== role || row.email !== identity.email) {
      row = await this.repository.upsert({
        userId: identity.id,
        email: identity.email,
        displayName: identity.name,
        role,
      });
    }
    const profile = this.toMe(row);
    if ((this.generations.get(identity.id) ?? 0) === generation) {
      this.cache.set(identity.id, { profile, expires: Date.now() + CACHE_MS });
    }
    return profile;
  }

  /**
   * Evicts a user's cached profile and increments their deletion generation counter.
   *
   * @param userId - Deleted user ID.
   */
  forget(userId: string): void {
    this.cache.delete(userId);
    this.generations.set(userId, (this.generations.get(userId) ?? 0) + 1);
  }

  /**
   * Updates the user's display name and invalidates profile and gallery caches.
   *
   * @param user - Authenticated user.
   * @param dto - Validated profile update payload.
   * @returns Updated user profile DTO.
   */
  async updateProfile(user: MeDto, dto: ProfileUpdate): Promise<MeDto> {
    const row = await this.repository.updateDisplayName(user.id, dto.displayName);
    this.cache.delete(user.id);
    this.webCache.revalidate(CACHE_TAGS.gallery);
    return this.toMe(row);
  }

  /**
   * Issues a signed upload URL for a user's avatar image.
   *
   * @param user - Authenticated user.
   * @param request - Image upload request metadata.
   * @returns Presigned upload ticket.
   */
  createAvatarUpload(user: MeDto, request: UploadRequest): Promise<UploadTicketDto> {
    return this.media.createImageUpload(user, request);
  }

  /**
   * Processes an uploaded avatar into a square WebP image, updates the profile, and deletes the old avatar.
   *
   * @param user - Authenticated user.
   * @param dto - Uploaded temporary key confirmation payload.
   * @returns Updated user profile DTO.
   */
  async confirmAvatar(user: MeDto, dto: AvatarConfirm): Promise<MeDto> {
    const current = await this.repository.findById(user.id);
    const safeUserId = user.id.replace(/[^a-zA-Z0-9_-]/g, '');
    const avatarPath = await this.media.ingestImage(user, dto.key, `avatars/${safeUserId}`, {
      square: AVATAR_SIZE,
    });
    const row = await this.repository.updateAvatarPath(user.id, avatarPath);
    if (current?.avatarPath) {
      await this.storage.remove(current.avatarPath).catch(() => undefined);
    }
    this.cache.delete(user.id);
    this.webCache.revalidate(CACHE_TAGS.gallery);
    return this.toMe(row);
  }

  /**
   * Removes the user's custom avatar from storage and clears it from their profile.
   *
   * @param user - Authenticated user.
   * @returns Updated user profile DTO.
   */
  async removeAvatar(user: MeDto): Promise<MeDto> {
    const current = await this.repository.findById(user.id);
    if (current?.avatarPath) {
      await this.storage.remove(current.avatarPath).catch(() => undefined);
    }
    const row = await this.repository.updateAvatarPath(user.id, null);
    this.cache.delete(user.id);
    this.webCache.revalidate(CACHE_TAGS.gallery);
    return this.toMe(row);
  }

  /**
   * Batch-loads user profiles by IDs into a lookup map.
   *
   * @param userIds - User IDs (duplicates are ignored).
   * @returns Map keyed by user ID.
   */
  async findByIds(userIds: string[]): Promise<Map<string, MeDto>> {
    const unique = [...new Set(userIds)];
    if (unique.length === 0) return new Map();
    const rows = await this.repository.findByIds(unique);
    return new Map(rows.map((row) => [row.userId, this.toMe(row)]));
  }

  // ---------- Owner ----------

  /**
   * Lists user profiles for the owner panel, newest first.
   *
   * @returns User records.
   */
  async list(): Promise<UserRecord[]> {
    return (await this.repository.list()).map((row) => this.toRecord(row));
  }

  /**
   * Loads one user for the owner panel.
   *
   * @param id - User ID.
   * @returns User record.
   * @throws `NotFoundException` when the user does not exist.
   */
  async get(id: string): Promise<UserRecord> {
    const row = await this.repository.findById(id);
    if (!row) throw new NotFoundException('Ese usuario no existe');
    return this.toRecord(row);
  }

  /**
   * Adds a user by email. They get this profile the first time they sign in with Google.
   *
   * @param input - Validated name and email.
   * @returns Created user record.
   * @throws `ConflictException` when the email already belongs to a user.
   */
  async create(input: UserCreate): Promise<UserRecord> {
    await this.assertEmailFree(input.email);
    const row = await this.repository
      .create({ ...input, userId: pendingUserId(input.email), role: this.roleFor(input.email) })
      .catch(rethrowDuplicate);
    return this.toRecord(row);
  }

  /**
   * Edits a user from the owner panel.
   *
   * @remarks
   * The email comes from Google once the person has signed in, so it only changes before that.
   *
   * @param id - User ID.
   * @param input - Validated fields to change.
   * @returns Updated user record. Its ID changes along with the email.
   * @throws `NotFoundException` when the user does not exist.
   * @throws `BadRequestException` when changing the email of someone who already signed in.
   * @throws `ConflictException` when the new email already belongs to a user.
   */
  async update(id: string, input: UserUpdate): Promise<UserRecord> {
    const current = await this.get(id);
    const email = input.email ?? current.email;
    const moved = email !== current.email;
    if (moved && !current.pending) {
      throw new BadRequestException('El email es el de su cuenta de Google y no se puede cambiar');
    }
    if (moved) await this.assertEmailFree(email);
    const nextId = moved ? pendingUserId(email) : id;
    const found = await this.repository
      .change(id, {
        ...(input.displayName !== undefined && { displayName: input.displayName }),
        ...(moved && { userId: nextId, email, role: this.roleFor(email) }),
      })
      .catch(rethrowDuplicate);
    if (!found) throw new NotFoundException('Ese usuario no existe');
    this.cache.delete(id);
    this.webCache.revalidate(CACHE_TAGS.gallery);
    return this.get(nextId);
  }

  // ---------- Internal ----------

  private async claimPending(identity: VerifiedIdentity, role: Role): Promise<Profile | null> {
    const claimed = await this.repository.change(pendingUserId(identity.email), {
      userId: identity.id,
      role,
      // The account starts now, not when the owner wrote the email down.
      createdAt: new Date(),
    });
    return claimed ? this.repository.findById(identity.id) : null;
  }

  private async assertEmailFree(email: string): Promise<void> {
    if (await this.repository.findByEmail(email)) throw new ConflictException(EMAIL_TAKEN);
  }

  private toRecord(row: Profile): UserRecord {
    return {
      ...this.toMe(row),
      createdAt: row.createdAt.toISOString(),
      pending: row.userId.startsWith(PENDING_PREFIX),
    };
  }

  private toMe(row: Profile): MeDto {
    return {
      id: row.userId,
      email: row.email,
      displayName: row.displayName,
      avatarUrl: row.avatarPath ? this.storage.publicUrl(row.avatarPath) : null,
      role: row.role,
    };
  }
}
