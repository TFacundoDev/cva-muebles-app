import { Injectable } from '@nestjs/common';
import {
  type AvatarConfirm,
  CACHE_TAGS,
  type MeDto,
  type ProfileUpdate,
  type Role,
  type UploadRequest,
  type UploadTicketDto,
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

  /** Role comes from OWNER_EMAILS: listed emails are owners; everyone else is a customer. */
  roleFor(email: string): Role {
    return this.config.env.OWNER_EMAILS.includes(email.toLowerCase()) ? 'owner' : 'customer';
  }

  /**
   * Creates the profile on first sign-in and keeps the role up to date.
   * Consequently, a user who deleted their account and signs back in starts
   * with a fresh empty profile, since their Supabase Auth user is not deleted.
   */
  async ensureProfile(identity: VerifiedIdentity): Promise<MeDto> {
    const cached = this.cache.get(identity.id);
    if (cached && cached.expires > Date.now()) return cached.profile;

    const generation = this.generations.get(identity.id) ?? 0;
    const role = this.roleFor(identity.email);
    let row = await this.repository.findById(identity.id);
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

  /** Evicts the in-memory shortcut: after account deletion that profile no longer exists. */
  forget(userId: string): void {
    this.cache.delete(userId);
    this.generations.set(userId, (this.generations.get(userId) ?? 0) + 1);
  }

  async updateProfile(user: MeDto, dto: ProfileUpdate): Promise<MeDto> {
    const row = await this.repository.updateDisplayName(user.id, dto.displayName);
    this.cache.delete(user.id);
    this.webCache.revalidate(CACHE_TAGS.gallery);
    return this.toMe(row);
  }

  createAvatarUpload(user: MeDto, request: UploadRequest): Promise<UploadTicketDto> {
    return this.media.createImageUpload(user, request);
  }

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

  async findByIds(userIds: string[]): Promise<Map<string, MeDto>> {
    const unique = [...new Set(userIds)];
    if (unique.length === 0) return new Map();
    const rows = await this.repository.findByIds(unique);
    return new Map(rows.map((row) => [row.userId, this.toMe(row)]));
  }

  async list(): Promise<(MeDto & { createdAt: string })[]> {
    const rows = await this.repository.list();
    return rows.map((row) => ({ ...this.toMe(row), createdAt: row.createdAt.toISOString() }));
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
