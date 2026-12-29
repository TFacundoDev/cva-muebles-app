import { productQuerySchema } from '@cva/shared';
import { describe, expect, it } from 'vitest';
import { parsePage, parseText } from '../search-params';

describe('parsePage', () => {
  it.each([
    ['3', 3],
    ['1.5', 1],
    ['0', 1],
    ['-2', 1],
    ['abc', 1],
    ['Infinity', 10_000],
    [undefined, 1],
    [['2', '5'], 2],
  ])('reads %j as %i', (raw, page) => {
    expect(parsePage(raw)).toBe(page);
    expect(productQuerySchema.safeParse({ page }).success).toBe(true);
  });
});

describe('parseText', () => {
  it('cuts a long search to what the API accepts', () => {
    const q = parseText(` ${'mesa '.repeat(40)}`, 80);
    expect(q?.startsWith('mesa mesa')).toBe(true);
    expect(productQuerySchema.safeParse({ q }).success).toBe(true);
  });

  it('takes the first of repeated parameters and ignores empty ones', () => {
    expect(parseText(['silla', 'mesa'], 80)).toBe('silla');
    expect(parseText('   ', 80)).toBeUndefined();
    expect(parseText(undefined, 80)).toBeUndefined();
  });
});
