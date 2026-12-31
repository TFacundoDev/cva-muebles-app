import { describe, expect, it } from 'vitest';
import { getSafeNext } from '../safe-next';

describe('getSafeNext', () => {
  it.each(['/mi-cuenta', '/muebles/living/mesa?foto=2#medidas'])('keeps the path %s', (path) => {
    expect(getSafeNext(path)).toBe(path);
  });

  it.each([
    null,
    '',
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '/\t/evil.example',
    '/.//evil.example',
    'javascript:alert(1)',
  ])('rejects %j', (value) => {
    expect(getSafeNext(value)).toBeNull();
  });
});
