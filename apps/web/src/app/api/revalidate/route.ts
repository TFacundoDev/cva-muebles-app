import { CACHE_TAGS } from '@cva/shared';
import { revalidateTag } from 'next/cache';
import { type NextRequest, NextResponse } from 'next/server';

const KNOWN_TAGS = new Set<string>(Object.values(CACHE_TAGS));

/**
 * Maximum time a stale copy can be served after an owner change: one day.
 * Without this cap, a rarely visited page could still show a hidden item weeks later.
 */
const STALE_SECONDS = 24 * 60 * 60;

/**
 * Called by the API when the owner changes data so the store regenerates
 * without waiting for the cache to expire. Protected by a shared secret
 * (REVALIDATE_SECRET, matching on both web and API).
 */
export async function POST(request: NextRequest) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || request.headers.get('x-revalidate-secret') !== secret) {
    return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as { tags?: unknown } | null;
  const tags = Array.isArray(body?.tags) ? body.tags.filter((tag): tag is string => KNOWN_TAGS.has(tag)) : [];
  // The next visit receives the stale copy and triggers regeneration; the one after sees the
  // change. With expire: 0 the cached copy is discarded, leaving nothing to show if the API is down.
  for (const tag of tags) revalidateTag(tag, { expire: STALE_SECONDS });
  return NextResponse.json({ revalidated: tags });
}
