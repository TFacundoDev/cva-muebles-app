import { Injectable, Logger } from '@nestjs/common';
import { CACHE_TAGS, type MeDto } from '@cva/shared';
import { FileStorage, toPrivateKey, toPublicKey } from '../../infrastructure/storage/file-storage.port.js';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service.js';
import { uploadPrefix } from '../media/media.service.js';
import { UsersService } from '../users/users.service.js';
import { AccountRepository } from './account.repository.js';

/**
 * Baja de la cuenta: borra los datos de la tienda, no el usuario de Supabase
 * Auth (la API no tiene la clave de administrador).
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

  async deleteAccount(user: MeDto): Promise<void> {
    const { avatarPath, imagePaths } = await this.repository.deleteUserData(user.id);
    this.users.forget(user.id);
    this.webCache.revalidate(CACHE_TAGS.gallery);

    // Los archivos van después de confirmar la base: si algo falla acá, los
    // datos ya no existen y solo queda un archivo suelto para limpiar.
    const safeUserId = user.id.replace(/[^a-zA-Z0-9_-]/g, '');
    const leftovers = await Promise.all(
      // Las carpetas propias suman subidas sin terminar y avatares viejos.
      [`avatars/${safeUserId}/`, uploadPrefix(user)].map((prefix) => this.listSafely(prefix)),
    );
    // Las dos variantes: una aprobación simultánea pudo mover la foto después de leer la ruta.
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
