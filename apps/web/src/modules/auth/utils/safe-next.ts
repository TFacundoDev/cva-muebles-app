// Never contacted: it only gives relative addresses something to resolve against.
const BASE = 'http://site.invalid';

/**
 * Validates the address to open after signing in, which anyone can put in a link.
 *
 * @remarks
 * Resolved the way browsers do: they read `\\` as `/` and skip tabs, so `/\\host` leaves the site.
 *
 * @param raw - Value of the `next` query parameter.
 * @returns Path inside this site, or `null` when it is missing or points elsewhere.
 */
export function getSafeNext(raw: string | null): string | null {
  if (!raw?.startsWith('/')) return null;
  try {
    const url = new URL(raw, BASE);
    const path = `${url.pathname}${url.search}${url.hash}`;
    // Resolving `/.//host` stays on this origin but leaves a path that points outside.
    return url.origin === BASE && !path.startsWith('//') ? path : null;
  } catch {
    return null;
  }
}
