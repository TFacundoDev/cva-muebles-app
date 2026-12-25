import type { UploadTicketDto } from '@cva/shared';

/**
 * Visibility is encoded in the key: anything starting with "private/" is stored in
 * private storage and can only be accessed via a signed URL. This avoids an extra
 * database column while leaving already-published photos unchanged.
 */
export const PRIVATE_PREFIX = 'private/';

export const isPrivateKey = (key: string): boolean => key.startsWith(PRIVATE_PREFIX);
export const toPrivateKey = (key: string): string => (isPrivateKey(key) ? key : `${PRIVATE_PREFIX}${key}`);
export const toPublicKey = (key: string): string => (isPrivateKey(key) ? key.slice(PRIVATE_PREFIX.length) : key);

/**
 * PORT: where photos and 3D models are stored.
 *
 * Services depend on this abstract class and never directly on R2 or disk.
 * Switching providers only requires writing another adapter and wiring it in StorageModule.
 */
export abstract class FileStorage {
  /** Signed URL so the browser can upload directly, bypassing the API. */
  abstract createUploadUrl(key: string, contentType: string): Promise<UploadTicketDto>;
  /** File size in bytes, or null if it does not exist. */
  abstract stat(key: string): Promise<{ size: number } | null>;
  abstract read(key: string): Promise<Buffer>;
  abstract write(key: string, data: Buffer, contentType: string): Promise<void>;
  /** Copies a file, including across private/public storage. Leaves the source intact; caller removes it. */
  abstract copy(from: string, to: string, contentType: string): Promise<void>;
  abstract remove(key: string): Promise<void>;
  abstract list(prefix: string): Promise<string[]>;
  /** Public URL used by the web frontend to display the file. Throws on private keys. */
  abstract publicUrl(key: string): string;
  /** Temporary signed URL to view a private file. */
  abstract signedReadUrl(key: string, ttlSeconds: number): Promise<string>;
}

/** Separate private storage used exclusively for backups. */
export abstract class BackupStorage {
  abstract readonly enabled: boolean;
  abstract write(key: string, data: Buffer, contentType: string): Promise<void>;
  abstract remove(key: string): Promise<void>;
  abstract list(prefix: string): Promise<string[]>;
}

const SAFE_KEY = /^[a-zA-Z0-9/_.-]+$/;

export function assertSafeKey(key: string): void {
  if (!SAFE_KEY.test(key) || key.includes('..') || key.startsWith('/')) {
    throw new Error(`Clave de archivo inválida: ${key}`);
  }
}
