import { randomInt } from 'node:crypto';
import type {
  ApiErrorBody,
  CategoryDto,
  GalleryMineDto,
  ProductAdminDto,
  ProductInput,
  UploadTicketDto,
} from '@cva/shared';
import sharp from 'sharp';
import { inject } from 'vitest';
import { OWNER_EMAIL } from './test-api.mjs';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface ApiResponse<T> {
  status: number;
  data: T;
}

/** Builds a token for `AUTH_MODE=dev`, which only carries the email and the name. */
export function devToken(email: string, name = 'Prueba'): string {
  return `dev.${Buffer.from(JSON.stringify({ email, name })).toString('base64url')}`;
}

export const OWNER = devToken(OWNER_EMAIL, 'Dueño Prueba');

/** A customer nobody else uses, so test files do not depend on each other. */
export function newCustomer(name = 'Clienta Prueba'): { email: string; token: string } {
  const email = `cliente-${Date.now()}-${randomInt(1e9)}@cva.test`;
  return { email, token: devToken(email, name) };
}

/** The API limits requests per IP: each caller gets its own unless a test wants to hit the limit. */
export function randomIp(): string {
  return `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;
}

export async function call<T = ApiErrorBody>(
  method: Method,
  path: string,
  options: { token?: string; body?: unknown; ip?: string } = {},
): Promise<ApiResponse<T>> {
  const { token, body, ip = randomIp() } = options;
  const response = await fetch(inject('apiUrl') + path, {
    method,
    headers: {
      'X-Forwarded-For': ip,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, data: (text ? JSON.parse(text) : null) as T };
}

/** A marker nobody else uses, safe inside names, slugs and woods. */
export function uniqueId(): string {
  return `${Date.now().toString(36)}${randomInt(1e9).toString(36)}`;
}

/** A small solid-color photo. */
export function jpegImage(width = 48, height = 32): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: '#8a5a2b' } }).jpeg().toBuffer();
}

/** Creates a product in its own new category. Published unless the overrides say otherwise. */
export async function createProduct(overrides: Partial<ProductInput> = {}): Promise<ProductAdminDto> {
  let categoryId = overrides.categoryId;
  if (!categoryId) {
    const body = { name: `Categoría ${uniqueId()}` };
    const category = await call<CategoryDto>('POST', '/admin/categories', { token: OWNER, body });
    if (category.status !== 201) throw new Error(`No category: ${JSON.stringify(category.data)}`);
    categoryId = category.data.id;
  }
  const body = { name: `Mueble ${uniqueId()}`, status: 'published', ...overrides, categoryId };
  const product = await call<ProductAdminDto>('POST', '/admin/products', { token: OWNER, body });
  if (product.status !== 201) throw new Error(`No product: ${JSON.stringify(product.data)}`);
  return product.data;
}

/** Uploads a customer photo of a product to the gallery. It stays pending review. */
export async function createGalleryPost(token: string, productId: string): Promise<GalleryMineDto> {
  const key = await uploadFile('/gallery/upload-url', token, await jpegImage(), 'image/jpeg');
  const body = { key, productId, consent: true };
  const post = await call<GalleryMineDto>('POST', '/gallery', { token, body });
  if (post.status !== 201) throw new Error(`No gallery post: ${JSON.stringify(post.data)}`);
  return post.data;
}

/** HTTP status of a file URL returned by the API. */
export async function fileStatus(url: string): Promise<number> {
  const response = await fetch(url);
  await response.arrayBuffer();
  return response.status;
}

/** Requests a signed URL and uploads the file to it. Returns the temporary key to confirm. */
export async function uploadFile(ticketPath: string, token: string, file: Buffer, contentType: string): Promise<string> {
  const ticket = await call<UploadTicketDto>('POST', ticketPath, { token, body: { contentType, sizeBytes: file.length } });
  if (ticket.status !== 201) throw new Error(`No upload URL: ${JSON.stringify(ticket.data)}`);
  const { uploadUrl, method, headers, key } = ticket.data;
  const response = await fetch(uploadUrl, { method, headers, body: new Uint8Array(file) });
  if (!response.ok) throw new Error(`Upload failed: ${response.status}`);
  return key;
}
