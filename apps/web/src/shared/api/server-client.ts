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
export const REVALIDATE_SECONDS = 300;

// If the API hangs without responding, the page cannot wait forever:
// after this timeout, the read is aborted and treated as an API outage.
export const API_TIMEOUT_MS = 8000;

export class ApiDownError extends Error {}

/**
 * Aborts the read when the API fails. `connection()` runs before throwing so
 * nothing built without data gets persisted as a static page:
 * - during `next build` without an API, the page falls back to per-request rendering;
 * - when regenerating an already published page, Next keeps the previous one;
 * - on a regular visit it does nothing, and the error reaches the caller.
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

/** Returns null if the API responds with 404. Throws ApiDownError on network or server errors. */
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

/** For resources that must always exist (lists, settings): 404 is treated as a failure, not empty. */
export async function readExisting<T>(path: string, tags: CacheTag[]): Promise<T> {
  return (await read<T>(path, tags)) ?? failRead(`La API respondió 404 (${path})`);
}

/** For non-critical data only: returns `fallback` when the API is down and no cached copy exists. */
export async function orWhenDown<T>(data: Promise<T>, fallback: T): Promise<T> {
  try {
    return await data;
  } catch (error) {
    // Next.js internal errors (used to bail out of static rendering) must propagate untouched.
    if (error instanceof ApiDownError) return fallback;
    throw error;
  }
}

export function toQuery(params: Record<string, string | number | boolean | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '' && value !== false) query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : '';
}
