/** Value of a URL query parameter as Next.js passes it: repeated parameters come as a list. */
type RawParam = string | string[] | undefined;

const MAX_PAGE = 10_000;

const first = (raw: RawParam) => (Array.isArray(raw) ? raw[0] : raw);

/**
 * Reads a page number from the URL, which visitors can edit freely.
 *
 * @returns Whole number the API accepts, or 1 when the value is not a page.
 */
export function parsePage(raw: RawParam): number {
  const page = Math.trunc(Number(first(raw)));
  return page >= 1 ? Math.min(page, MAX_PAGE) : 1;
}

/**
 * Reads a text from the URL, cut to the length the API accepts.
 *
 * @returns Trimmed text, or `undefined` when there is none.
 */
export function parseText(raw: RawParam, max: number): string | undefined {
  return first(raw)?.trim().slice(0, max).trim() || undefined;
}
