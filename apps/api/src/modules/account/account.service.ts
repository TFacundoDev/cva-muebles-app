import { Injectable, Logger } from '@nestjs/common';
import { CACHE_TAGS, type MeDto } from '@cva/shared';
import { FileStorage, toPrivateKey, toPublicKey } from '../../infrastructure/storage/file-storage.port.js';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service.js';
import { uploadPrefix } from '../media/media.service.js';
import { UsersService } from '../users/users.service.js';
import { AccountRepository } from './account.repository.js';

/**
 * Service coordinating store account deletion and orphaned media cleanup.
 *
 * @remarks
 * Deletes store database records and uploaded files, but does not delete the
 * external Supabase Auth user because the API does not hold the service role key.
 */
@Injectable()
export class AccountService {
  private readonly logger = new Logger(AccountService.name);

  constructor(
    private readonly repository: AccountRepository,
    private readonly storage: FileStorage,
    private readonly users: UsersService,
    private readonly webCache: WebCacheService,
  ) {}

  /**
   * Deletes all store data and storage files belonging to the given user.
   *
   * @param user - Authenticated user requesting deletion.
   */
  async deleteAccount(user: MeDto): Promise<void> {
    const { avatarPath, imagePaths } = await this.repository.deleteUserData(user.id);
    this.users.forget(user.id);
    this.webCache.revalidate(CACHE_TAGS.gallery);

    // Files are deleted after the DB commit: if anything fails here, the DB
    // records are already gone and only an orphaned file remains to clean up.
    const safeUserId = user.id.replace(/[^a-zA-Z0-9_-]/g, '');
    const leftovers = await Promise.all(
      // User-owned prefixes also include unfinished uploads and old avatars.
      [`avatars/${safeUserId}/`, uploadPrefix(user)].map((prefix) => this.listSafely(prefix)),
    );
    // Both variants: a concurrent approval could have moved the photo after the path was read.
    const photoKeys = imagePaths.flatMap((path) => [toPublicKey(path), toPrivateKey(path)]);
    const keys = new Set([...photoKeys, ...(avatarPath ? [avatarPath] : []), ...leftovers.flat()]);
    await Promise.all(
      [...keys].map((key) =>
        this.storage.remove(key).catch((error: Error) => {
          this.logger.warn(`No se pudo borrar el archivo ${key}: ${error.message}`);
        }),
      ),
    );
  }

  private async listSafely(prefix: string): Promise<string[]> {
    try {
      return await this.storage.list(prefix);
    } catch (error) {
      this.logger.warn(`No se pudo listar ${prefix}: ${(error as Error).message}`);
      return [];
    }
  }
}
