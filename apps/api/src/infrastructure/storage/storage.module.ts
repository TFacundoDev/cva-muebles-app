import { join } from 'node:path';
import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  Global,
  Header,
  Module,
  NotFoundException,
  Put,
  Query,
  Req,
  StreamableFile,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { AppConfig } from '../../config/app-config.js';
import { BackupStorage, FileStorage, isPrivateKey } from './file-storage.port.js';
import { LocalStorage } from './local.storage.js';
import { R2Storage } from './r2.storage.js';

const CONTENT_TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/**
 * Controller that mimics signed upload and private-read URLs when using {@link LocalStorage}.
 */
@Controller('storage/local')
export class LocalUploadController {
  constructor(private readonly storage: FileStorage) {}

  /**
   * Accepts a signed binary upload and stores it on local disk.
   *
   * @param key - Target storage key.
   * @param contentType - Expected MIME type.
   * @param exp - Expiration timestamp in epoch milliseconds.
   * @param sig - HMAC upload signature.
   * @param req - Raw Express request carrying the binary body.
   * @returns Confirmation object `{ ok: true }`.
   * @throws `NotFoundException` if local storage is not active.
   * @throws `ForbiddenException` if the signature or expiration is invalid.
   * @throws `BadRequestException` if the request body is missing or empty.
   */
  @Put('upload')
  async upload(
    @Query('key') key: string,
    @Query('type') contentType: string,
    @Query('exp') exp: string,
    @Query('sig') sig: string,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    if (!(this.storage instanceof LocalStorage)) throw new NotFoundException();
    if (!key || !contentType || !sig || !this.storage.verify(key, contentType, Number(exp), sig)) {
      throw new ForbiddenException('La URL de subida no es válida o ya venció');
    }
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      throw new BadRequestException('No llegó ningún archivo');
    }
    await this.storage.write(key, req.body);
    return { ok: true };
  }

  // Unthrottled: the admin panel renders many photos at once and the signature already protects access.
  /**
   * Streams a private file from local disk after verifying its signed read URL.
   *
   * @param key - Private storage key.
   * @param exp - Expiration timestamp in epoch milliseconds.
   * @param sig - HMAC read signature.
   * @returns Streamable file response with appropriate `Content-Type`.
   * @throws `NotFoundException` if local storage is inactive or the file does not exist.
   * @throws `ForbiddenException` if the key is not private or the signature is invalid.
   */
  @Get('read')
  @SkipThrottle()
  @Header('Cache-Control', 'private, no-store')
  async read(
    @Query('key') key: string,
    @Query('exp') exp: string,
    @Query('sig') sig: string,
  ): Promise<StreamableFile> {
    if (!(this.storage instanceof LocalStorage)) throw new NotFoundException();
    // typeof: a repeated query parameter arrives as an array.
    if (
      typeof key !== 'string' ||
      typeof sig !== 'string' ||
      !isPrivateKey(key) ||
      !this.storage.verifyRead(key, Number(exp), sig)
    ) {
      throw new ForbiddenException('El enlace no es válido o ya venció');
    }
    if (!(await this.storage.stat(key))) throw new NotFoundException('El archivo no existe');
    const type = CONTENT_TYPES[key.slice(key.lastIndexOf('.') + 1)] ?? 'application/octet-stream';
    return new StreamableFile(await this.storage.read(key), { type });
  }
}

/**
 * Selects which adapter is bound to each port based on .env.
 * This is the only place in the API that knows about concrete storage classes.
 */
@Global()
@Module({
  controllers: [LocalUploadController],
  providers: [
    {
      provide: FileStorage,
      inject: [AppConfig],
      useFactory: ({ env }: AppConfig): FileStorage =>
        env.STORAGE_DRIVER === 'r2'
          ? new R2Storage({
              accountId: env.R2_ACCOUNT_ID,
              accessKeyId: env.R2_ACCESS_KEY_ID,
              secretAccessKey: env.R2_SECRET_ACCESS_KEY,
              bucket: env.R2_BUCKET,
              publicUrl: env.R2_PUBLIC_URL,
              privateBucket: env.R2_BACKUP_BUCKET,
            })
          : new LocalStorage({
              dir: env.STORAGE_LOCAL_DIR,
              publicApiUrl: env.PUBLIC_API_URL,
              signingSecret: env.UPLOAD_SIGNING_SECRET,
            }),
    },
    {
      provide: BackupStorage,
      inject: [AppConfig],
      useFactory: ({ env }: AppConfig): BackupStorage => {
        if (env.STORAGE_DRIVER === 'local') {
          // Sibling folder of the public one: never served over HTTP.
          return new LocalStorage({
            dir: join(env.STORAGE_LOCAL_DIR, '..', 'storage-backups'),
            publicApiUrl: '',
            signingSecret: env.UPLOAD_SIGNING_SECRET,
          });
        }
        return new R2Storage({
          accountId: env.R2_ACCOUNT_ID,
          accessKeyId: env.R2_ACCESS_KEY_ID,
          secretAccessKey: env.R2_SECRET_ACCESS_KEY,
          bucket: env.R2_BACKUP_BUCKET,
          publicUrl: '',
        });
      },
    },
  ],
  exports: [FileStorage, BackupStorage],
})
export class StorageModule {}
