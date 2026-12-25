import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { UploadTicketDto } from '@cva/shared';
import { assertSafeKey, type BackupStorage, type FileStorage, isPrivateKey } from './file-storage.port.js';

/** Configuration options for {@link R2Storage}. */
export interface R2Options {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  publicUrl: string;
  /** Non-public bucket where `private/` keys are stored. */
  privateBucket?: string;
}

// Final files have a unique ID in their key, so public ones can be cached forever.
const cacheControl = (key: string) =>
  isPrivateKey(key) ? 'private, no-store' : 'public, max-age=31536000, immutable';

/**
 * Cloudflare R2 storage adapter implementing {@link FileStorage} and {@link BackupStorage}
 * over the S3-compatible API.
 */
export class R2Storage implements FileStorage, BackupStorage {
  readonly enabled = true;
  private readonly client: S3Client;

  constructor(private readonly options: R2Options) {
    this.client = new S3Client({
      region: 'auto',
      endpoint: `https://${options.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: options.accessKeyId,
        secretAccessKey: options.secretAccessKey,
      },
      // By default the SDK adds a checksum computed over an empty body to signed
      // URLs, causing browser uploads to fail. This only adds it when required.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
  }

  // Never fall back to the public bucket: better to fail than expose a private file.
  private bucketFor(key: string): string {
    if (!isPrivateKey(key)) return this.options.bucket;
    if (!this.options.privateBucket) throw new Error(`Falta el bucket privado para: ${key}`);
    return this.options.privateBucket;
  }

  /**
   * Generates a presigned S3 PUT URL valid for 10 minutes.
   *
   * @param key - Destination object key.
   * @param contentType - Expected MIME type.
   * @returns Upload ticket with presigned URL and required headers.
   */
  async createUploadUrl(key: string, contentType: string): Promise<UploadTicketDto> {
    assertSafeKey(key);
    const command = new PutObjectCommand({
      Bucket: this.bucketFor(key),
      Key: key,
      ContentType: contentType,
    });
    const uploadUrl = await getSignedUrl(this.client, command, { expiresIn: 600 });
    return { key, uploadUrl, method: 'PUT', headers: { 'Content-Type': contentType } };
  }

  /**
   * Retrieves object size via `HeadObject`.
   *
   * @param key - Object key to inspect.
   * @returns File size in bytes, or `null` if the object returns HTTP 404.
   */
  async stat(key: string): Promise<{ size: number } | null> {
    try {
      const head = await this.client.send(
        new HeadObjectCommand({ Bucket: this.bucketFor(key), Key: key }),
      );
      return { size: head.ContentLength ?? 0 };
    } catch (error) {
      const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
      if (status === 404) return null;
      throw error;
    }
  }

  /**
   * Downloads an object's contents from R2.
   *
   * @param key - Object key to read.
   * @returns File contents buffer.
   * @throws `Error` when the object body is missing.
   */
  async read(key: string): Promise<Buffer> {
    const object = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucketFor(key), Key: key }),
    );
    if (!object.Body) throw new Error(`Archivo vacío: ${key}`);
    return Buffer.from(await object.Body.transformToByteArray());
  }

  /**
   * Uploads an object to R2 with visibility-appropriate `Cache-Control` metadata.
   *
   * @param key - Destination object key.
   * @param data - Object bytes.
   * @param contentType - MIME type of the object.
   */
  async write(key: string, data: Buffer, contentType: string): Promise<void> {
    assertSafeKey(key);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucketFor(key),
        Key: key,
        Body: data,
        ContentType: contentType,
        CacheControl: cacheControl(key),
      }),
    );
  }

  /**
   * Copies an object within R2, replacing metadata so `Cache-Control` matches the destination bucket.
   *
   * @param from - Source object key.
   * @param to - Destination object key.
   * @param contentType - MIME type applied to the copied object.
   */
  async copy(from: string, to: string, contentType: string): Promise<void> {
    assertSafeKey(from);
    assertSafeKey(to);
    await this.client.send(
      new CopyObjectCommand({
        Bucket: this.bucketFor(to),
        Key: to,
        CopySource: `${this.bucketFor(from)}/${from}`,
        // REPLACE: the copy must not inherit the source's Cache-Control, which depends on its bucket/prefix.
        MetadataDirective: 'REPLACE',
        ContentType: contentType,
        CacheControl: cacheControl(to),
      }),
    );
  }

  /**
   * Deletes an object from R2.
   *
   * @param key - Object key to delete.
   */
  async remove(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucketFor(key), Key: key }));
  }

  /**
   * Lists object keys matching a prefix in the appropriate bucket.
   *
   * @param prefix - Key prefix filter.
   * @returns Matching object keys.
   */
  async list(prefix: string): Promise<string[]> {
    const result = await this.client.send(
      new ListObjectsV2Command({ Bucket: this.bucketFor(prefix), Prefix: prefix }),
    );
    return (result.Contents ?? []).map((o) => o.Key).filter((k): k is string => !!k);
  }

  /**
   * Builds the public R2 URL for a non-private key.
   *
   * @param key - Public object key.
   * @returns Publicly accessible URL.
   * @throws `Error` when given a private key.
   */
  publicUrl(key: string): string {
    if (isPrivateKey(key)) throw new Error(`Un archivo privado no tiene URL pública: ${key}`);
    return `${this.options.publicUrl.replace(/\/$/, '')}/${key}`;
  }

  /**
   * Generates a presigned S3 GET URL for reading a private object.
   *
   * @param key - Private object key.
   * @param ttlSeconds - Expiration lifetime in seconds.
   * @returns Expiring signed read URL.
   */
  signedReadUrl(key: string, ttlSeconds: number): Promise<string> {
    assertSafeKey(key);
    const command = new GetObjectCommand({ Bucket: this.bucketFor(key), Key: key });
    return getSignedUrl(this.client, command, { expiresIn: ttlSeconds });
  }
}
