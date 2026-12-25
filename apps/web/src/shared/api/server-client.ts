import type { CacheTag } from '@cva/shared';
import { connection } from 'next/server';
import { cache } from 'react';
import { SERVER_API_URL } from '@/shared/config/env';

// Server-side API reads from Next.js for the public store.
//
// Each response is cached with a tag. When the owner changes data,
// the API calls /api/revalidate with that tag: the next visit triggers
// regeneration and the following one sees the new data. If that signal
// is missed, the cache still expires after 5 minutes.
//
// If the API is down, the read fails (never returning a fabricated empty list)
// so Next.js discards the failed regeneration and keeps serving the last good copy.
/** Default ISR revalidation interval in seconds when on-demand revalidation is missed. */
export const REVALIDATE_SECONDS = 300;

/** Maximum time in milliseconds to wait for a server-side API read before aborting. */
export const API_TIMEOUT_MS = 8000;

/** Error thrown when the backend API is unreachable or fails unexpectedly during SSR. */
export class ApiDownError extends Error {}

/**
 * Aborts the read when the API fails.
 *
 * @remarks
 * `connection()` runs before throwing so nothing built without data gets persisted as a static page:
 * - during `next build` without an API, the page falls back to per-request rendering;
 * - when regenerating an already published page, Next keeps the previous one;
 * - on a regular visit it does nothing, and the error reaches the caller.
 *
 * @param message - Diagnostic error message describing the failed read.
 * @returns Never resolves; always throws {@link ApiDownError}.
 */
async function failRead(message: string): Promise<never> {
  console.error(message);
  await connection();
  throw new ApiDownError(message);
}

// With `signal`, fetch no longer deduplicates repeated reads within one request
// (layout and page ask for the same data); `cache` restores deduping. Tags are
// passed as a string because `cache` compares arguments by identity.
const request = cache(async (path: string, tags: string) => {
  const response = await fetch(`${SERVER_API_URL}${path}`, {
    next: { revalidate: REVALIDATE_SECONDS, tags: tags.split(',') },
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
  });
  // Read the body inside the timeout scope too: it can also hang mid-stream.
  return { status: response.status, ok: response.ok, body: response.ok ? await response.json() : null };
});

/**
 * Fetches a JSON resource from the API for server components using Next.js cache tags.
 *
 * @param path - API path relative to `SERVER_API_URL`.
 * @param tags - Cache tags attached to the cached response.
 * @returns Parsed response body, or `null` if the API responds with 404.
 */
export async function read<T>(path: string, tags: CacheTag[]): Promise<T | null> {
  let response: Awaited<ReturnType<typeof request>>;
  try {
    response = await request(path, tags.join(','));
  } catch {
    return failRead(`La API no responde (${path})`);
  }
  if (response.status === 404) return null;
  if (!response.ok) return failRead(`La API respondió ${response.status} (${path})`);
  return response.body as T;
}

/**
 * Fetches a required JSON resource from the API, treating 404 as a failure.
 *
 * @param path - API path relative to `SERVER_API_URL`.
 * @param tags - Cache tags attached to the cached response.
 * @returns Parsed response body.
 */
export async function readExisting<T>(path: string, tags: CacheTag[]): Promise<T> {
  return (await read<T>(path, tags)) ?? failRead(`La API respondió 404 (${path})`);
}

/**
 * Returns a fallback value when a non-critical server read fails with {@link ApiDownError}.
 *
 * @param data - Promise produced by a server API read.
 * @param fallback - Value returned if the API is down and no cached copy exists.
 * @returns Resolved API data or the provided fallback.
 */
export async function orWhenDown<T>(data: Promise<T>, fallback: T): Promise<T> {
  try {
    return await data;
  } catch (error) {
    // Next.js internal errors (used to bail out of static rendering) must propagate untouched.
    if (error instanceof ApiDownError) return fallback;
    throw error;
  }
}

/**
 * Serializes a parameter map into a URL query string, skipping undefined, empty, and false values.
 *
 * @param params - Query parameter key-value pairs.
 * @returns Query string prefixed with `?`, or an empty string when no parameters apply.
 */
export function toQuery(params: Record<string, string | number | boolean | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '' && value !== false) query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : '';
}
