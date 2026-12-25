import { createHmac, timingSafeEqual } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import type { UploadTicketDto } from '@cva/shared';
import { assertSafeKey, type BackupStorage, type FileStorage, isPrivateKey } from './file-storage.port.js';

export interface LocalOptions {
  dir: string;
  publicApiUrl: string;
  signingSecret: string;
  /** Defaults to a sibling folder of `dir` named storage-private. */
  privateDir?: string;
}

/**
 * ADAPTER: local disk storage for developing without an R2 account.
 * Mimics signed URLs: uploads go to an API endpoint
 * (LocalUploadController) that verifies the signature before saving.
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

  sign(key: string, contentType: string, expires: number): string {
    return createHmac('sha256', this.options.signingSecret)
      .update(`${key}\n${contentType}\n${expires}`)
      .digest('hex');
  }

  verify(key: string, contentType: string, expires: number, signature: string): boolean {
    return this.matches(this.sign(key, contentType, expires), expires, signature);
  }

  // The "read" prefix prevents an upload signature from being used to read, and vice versa.
  private signRead(key: string, expires: number): string {
    return createHmac('sha256', this.options.signingSecret).update(`read\n${key}\n${expires}`).digest('hex');
  }

  verifyRead(key: string, expires: number, signature: string): boolean {
    return this.matches(this.signRead(key, expires), expires, signature);
  }

  private matches(expectedHex: string, expires: number, signature: string): boolean {
    if (!Number.isFinite(expires) || expires < Date.now()) return false;
    const expected = Buffer.from(expectedHex);
    const given = Buffer.from(signature);
    return expected.length === given.length && timingSafeEqual(expected, given);
  }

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

  async stat(key: string): Promise<{ size: number } | null> {
    try {
      const info = await stat(this.path(key));
      return { size: info.size };
    } catch {
      return null;
    }
  }

  read(key: string): Promise<Buffer> {
    return readFile(this.path(key));
  }

  async write(key: string, data: Buffer): Promise<void> {
    const file = this.path(key);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, data);
  }

  async copy(from: string, to: string): Promise<void> {
    const target = this.path(to);
    await mkdir(dirname(target), { recursive: true });
    await copyFile(this.path(from), target);
  }

  async remove(key: string): Promise<void> {
    await rm(this.path(key), { force: true });
  }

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

  publicUrl(key: string): string {
    if (isPrivateKey(key)) throw new Error(`Un archivo privado no tiene URL pública: ${key}`);
    return `${this.options.publicApiUrl}/files/${key}`;
  }

  async signedReadUrl(key: string, ttlSeconds: number): Promise<string> {
    assertSafeKey(key);
    const expires = Date.now() + ttlSeconds * 1000;
    const params = new URLSearchParams({ key, exp: String(expires), sig: this.signRead(key, expires) });
    return `${this.options.publicApiUrl}/storage/local/read?${params}`;
  }
}
