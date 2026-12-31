import { describe, expect, it, vi } from 'vitest';
import { findNewerIds } from '../newer-ids';

describe('findNewerIds', () => {
  it('searches each group, sorted newest first, without reading every date', async () => {
    const dates: Record<string, string> = { f1: '2026-05', f2: '2026-01' };
    const catalog = [
      { id: 'f1', featured: true },
      { id: 'f2', featured: true },
      ...Array.from({ length: 40 }, (_, index) => {
        dates[`n${index}`] = String(2000 - index);
        return { id: `n${index}`, featured: false };
      }),
    ];
    const createdAtOf = vi.fn(async (id: string) => dates[id]);

    const newer = await findNewerIds(catalog, { id: 'n0', createdAt: '2026-03' }, createdAtOf);

    expect(newer).toEqual(['f1']);
    expect(createdAtOf.mock.calls.length).toBeLessThan(10);
  });
});
