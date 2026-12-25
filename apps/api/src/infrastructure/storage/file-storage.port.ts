import type { UploadTicketDto } from '@cva/shared';

/**
 * Prefix marking keys stored in private storage and accessible only via signed URLs.
 *
 * @remarks
 * Encoding visibility in the key prefix avoids an extra database column while
 * leaving already-published asset keys unchanged.
 */
export const PRIVATE_PREFIX = 'private/';

/**
 * Checks whether a storage key points to private storage.
 *
 * @param key - Object storage key.
 * @returns `true` if the key starts with {@link PRIVATE_PREFIX}.
 */
export const isPrivateKey = (key: string): boolean => key.startsWith(PRIVATE_PREFIX);

/**
 * Ensures a storage key is prefixed with {@link PRIVATE_PREFIX}.
 *
 * @param key - Object storage key.
 * @returns Key inside private storage.
 */
export const toPrivateKey = (key: string): string => (isPrivateKey(key) ? key : `${PRIVATE_PREFIX}${key}`);

/**
 * Strips {@link PRIVATE_PREFIX} from a storage key if present.
 *
 * @param key - Object storage key.
 * @returns Key inside public storage.
 */
export const toPublicKey = (key: string): string => (isPrivateKey(key) ? key.slice(PRIVATE_PREFIX.length) : key);

/**
 * Storage port for photos and 3D models.
 *
 * @remarks
 * Services depend on this abstract class rather than concrete R2 or local disk adapters.
 */
export abstract class FileStorage {
  /**
   * Generates a presigned upload ticket so clients can upload directly to storage.
   *
   * @param key - Destination storage key.
   * @param contentType - Expected MIME type of the uploaded file.
   * @returns Upload URL, HTTP method, and required headers.
   */
  abstract createUploadUrl(key: string, contentType: string): Promise<UploadTicketDto>;

  /**
   * Reads file metadata without downloading the file body.
   *
   * @param key - Object storage key.
   * @returns File size in bytes, or `null` if the object does not exist.
   */
  abstract stat(key: string): Promise<{ size: number } | null>;

  /**
   * Downloads the full contents of a stored object.
   *
   * @param key - Object storage key.
   * @returns File contents as a buffer.
   */
  abstract read(key: string): Promise<Buffer>;

  /**
   * Writes or overwrites an object in storage.
   *
   * @param key - Destination storage key.
   * @param data - Raw file bytes.
   * @param contentType - MIME type of the object.
   */
  abstract write(key: string, data: Buffer, contentType: string): Promise<void>;

  /**
   * Copies an object within storage, including across private and public buckets.
   *
   * @remarks
   * Leaves the source object intact; callers must remove it separately if moving.
   *
   * @param from - Source storage key.
   * @param to - Destination storage key.
   * @param contentType - MIME type applied to the copied object.
   */
  abstract copy(from: string, to: string, contentType: string): Promise<void>;

  /**
   * Deletes an object from storage if it exists.
   *
   * @param key - Object storage key.
   */
  abstract remove(key: string): Promise<void>;

  /**
   * Lists storage keys matching a prefix.
   *
   * @param prefix - Key prefix filter.
   * @returns Matching storage keys.
   */
  abstract list(prefix: string): Promise<string[]>;

  /**
   * Builds the public CDN or static URL for a non-private key.
   *
   * @param key - Public storage key.
   * @returns Publicly accessible URL.
   * @throws `Error` when given a private key.
   */
  abstract publicUrl(key: string): string;

  /**
   * Generates a temporary signed URL to read a private object.
   *
   * @param key - Private storage key.
   * @param ttlSeconds - Expiration lifetime in seconds.
   * @returns Expiring signed read URL.
   */
  abstract signedReadUrl(key: string, ttlSeconds: number): Promise<string>;
}

/** Isolated private storage port dedicated exclusively to database backups. */
export abstract class BackupStorage {
  /** Whether backup storage is configured and active. */
  abstract readonly enabled: boolean;

  /**
   * Stores a backup archive.
   *
   * @param key - Backup object key.
   * @param data - Archive bytes.
   * @param contentType - MIME type of the archive.
   */
  abstract write(key: string, data: Buffer, contentType: string): Promise<void>;

  /**
   * Deletes a backup archive.
   *
   * @param key - Backup object key.
   */
  abstract remove(key: string): Promise<void>;

  /**
   * Lists backup keys under a prefix.
   *
   * @param prefix - Key prefix filter.
   * @returns Matching backup keys.
   */
  abstract list(prefix: string): Promise<string[]>;
}

const SAFE_KEY = /^[a-zA-Z0-9/_.-]+$/;

/**
 * Validates that a storage key contains only safe path characters and no directory traversal.
 *
 * @param key - Storage key to validate.
 * @throws `Error` when the key contains disallowed characters, `..`, or a leading slash.
 */
export function assertSafeKey(key: string): void {
  if (!SAFE_KEY.test(key) || key.includes('..') || key.startsWith('/')) {
    throw new Error(`Clave de archivo inválida: ${key}`);
  }
}
