import { createHmac, timingSafeEqual } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import type { UploadTicketDto } from '@cva/shared';
import { assertSafeKey, type BackupStorage, type FileStorage, isPrivateKey } from './file-storage.port.js';

/** Configuration options for {@link LocalStorage}. */
export interface LocalOptions {
  dir: string;
  publicApiUrl: string;
  signingSecret: string;
  /** Defaults to a sibling folder of `dir` named `storage-private`. */
  privateDir?: string;
}

/**
 * Local disk storage adapter implementing {@link FileStorage} and {@link BackupStorage}.
 *
 * @remarks
 * Mimics signed URLs for local development by issuing HMAC-signed API endpoints
 * handled by `LocalUploadController`.
 */
export class LocalStorage implements FileStorage, BackupStorage {
  readonly enabled = true;
  readonly root: string;
  /** Kept outside `root`, which is the only directory served over HTTP without a signature. */
  readonly privateRoot: string;

  constructor(private readonly options: LocalOptions) {
    this.root = resolve(options.dir);
    this.privateRoot = resolve(options.privateDir ?? join(options.dir, '..', 'storage-private'));
  }

  private rootFor(key: string): string {
    return isPrivateKey(key) ? this.privateRoot : this.root;
  }

  private path(key: string): string {
    assertSafeKey(key);
    return join(this.rootFor(key), key);
  }

  /**
   * Computes an HMAC-SHA256 upload signature for a key, content type, and expiration timestamp.
   *
   * @param key - Target storage key.
   * @param contentType - Expected MIME type.
   * @param expires - Expiration timestamp in epoch milliseconds.
   * @returns Hexadecimal HMAC signature.
   */
  sign(key: string, contentType: string, expires: number): string {
    return createHmac('sha256', this.options.signingSecret)
      .update(`${key}\n${contentType}\n${expires}`)
      .digest('hex');
  }

  /**
   * Verifies an upload URL signature and expiration timestamp.
   *
   * @param key - Target storage key.
   * @param contentType - Expected MIME type.
   * @param expires - Expiration timestamp in epoch milliseconds.
   * @param signature - Hexadecimal HMAC signature to validate.
   * @returns `true` if the signature is valid and not expired.
   */
  verify(key: string, contentType: string, expires: number, signature: string): boolean {
    return this.matches(this.sign(key, contentType, expires), expires, signature);
  }

  // The "read" prefix prevents an upload signature from being used to read, and vice versa.
  private signRead(key: string, expires: number): string {
    return createHmac('sha256', this.options.signingSecret).update(`read\n${key}\n${expires}`).digest('hex');
  }

  /**
   * Verifies a private read URL signature and expiration timestamp.
   *
   * @param key - Private storage key.
   * @param expires - Expiration timestamp in epoch milliseconds.
   * @param signature - Hexadecimal HMAC signature to validate.
   * @returns `true` if the signature is valid and not expired.
   */
  verifyRead(key: string, expires: number, signature: string): boolean {
    return this.matches(this.signRead(key, expires), expires, signature);
  }

  private matches(expectedHex: string, expires: number, signature: string): boolean {
    if (!Number.isFinite(expires) || expires < Date.now()) return false;
    const expected = Buffer.from(expectedHex);
    const given = Buffer.from(signature);
    return expected.length === given.length && timingSafeEqual(expected, given);
  }

  /**
   * Creates a signed local upload ticket valid for 10 minutes.
   *
   * @param key - Destination storage key.
   * @param contentType - Expected MIME type.
   * @returns Signed upload ticket pointing to the local upload endpoint.
   */
  async createUploadUrl(key: string, contentType: string): Promise<UploadTicketDto> {
    assertSafeKey(key);
    const expires = Date.now() + 10 * 60 * 1000;
    const params = new URLSearchParams({
      key,
      type: contentType,
      exp: String(expires),
      sig: this.sign(key, contentType, expires),
    });
    return {
      key,
      uploadUrl: `${this.options.publicApiUrl}/storage/local/upload?${params}`,
      method: 'PUT',
      headers: { 'Content-Type': contentType },
    };
  }

  /**
   * Checks whether a file exists on disk and returns its byte size.
   *
   * @param key - Storage key to inspect.
   * @returns Object with file size in bytes, or `null` if not found.
   */
  async stat(key: string): Promise<{ size: number } | null> {
    try {
      const info = await stat(this.path(key));
      return { size: info.size };
    } catch {
      return null;
    }
  }

  /**
   * Reads a file from local disk.
   *
   * @param key - Storage key to read.
   * @returns File contents buffer.
   */
  read(key: string): Promise<Buffer> {
    return readFile(this.path(key));
  }

  /**
   * Writes a buffer to local disk, creating parent directories if needed.
   *
   * @param key - Destination storage key.
   * @param data - File bytes to write.
   */
  async write(key: string, data: Buffer): Promise<void> {
    const file = this.path(key);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, data);
  }

  /**
   * Copies a file on disk, including between public and private roots.
   *
   * @param from - Source storage key.
   * @param to - Destination storage key.
   */
  async copy(from: string, to: string): Promise<void> {
    const target = this.path(to);
    await mkdir(dirname(target), { recursive: true });
    await copyFile(this.path(from), target);
  }

  /**
   * Removes a file from local disk if present.
   *
   * @param key - Storage key to delete.
   */
  async remove(key: string): Promise<void> {
    await rm(this.path(key), { force: true });
  }

  /**
   * Lists stored keys matching a directory prefix on local disk.
   *
   * @param prefix - Key prefix to match.
   * @returns Matching storage keys.
   */
  async list(prefix: string): Promise<string[]> {
    const dir = dirname(join(this.rootFor(prefix), `${prefix}x`));
    try {
      const names = await readdir(dir);
      const base = prefix.includes('/') ? prefix.slice(0, prefix.lastIndexOf('/') + 1) : '';
      return names.map((n) => `${base}${n}`).filter((k) => k.startsWith(prefix));
    } catch {
      return [];
    }
  }

  /**
   * Returns the static HTTP URL for a public file.
   *
   * @param key - Public storage key.
   * @returns Public file URL.
   * @throws `Error` when called with a private key.
   */
  publicUrl(key: string): string {
    if (isPrivateKey(key)) throw new Error(`Un archivo privado no tiene URL pública: ${key}`);
    return `${this.options.publicApiUrl}/files/${key}`;
  }

  /**
   * Generates an expiring signed URL to read a private file from the local API.
   *
   * @param key - Private storage key.
   * @param ttlSeconds - Expiration lifetime in seconds.
   * @returns Signed local read URL.
   */
  async signedReadUrl(key: string, ttlSeconds: number): Promise<string> {
    assertSafeKey(key);
    const expires = Date.now() + ttlSeconds * 1000;
    const params = new URLSearchParams({ key, exp: String(expires), sig: this.signRead(key, expires) });
    return `${this.options.publicApiUrl}/storage/local/read?${params}`;
  }
}
