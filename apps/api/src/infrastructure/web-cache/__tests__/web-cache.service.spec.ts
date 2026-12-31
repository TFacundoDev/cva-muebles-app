import { CACHE_TAGS } from '@cva/shared';
import { Logger } from '@nestjs/common';
import type { MockInstance } from 'vitest';
import { WebCacheService } from '../web-cache.service.js';

function setup(secret = 's3cret', urls = ['https://a.test/', 'https://b.test']) {
  return new WebCacheService({ env: { WEB_URLS: urls, REVALIDATE_SECRET: secret } } as never);
}

describe('WebCacheService', () => {
  const fetchMock = vi.fn();
  let warn: MockInstance;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    fetchMock.mockReset().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    warn.mockRestore();
  });

  it('no avisa a nadie si no hay secreto configurado', () => {
    setup('').revalidate(CACHE_TAGS.products);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('avisa a cada web con el secreto y las etiquetas', () => {
    setup().revalidate(CACHE_TAGS.products, CACHE_TAGS.gallery);

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'https://a.test/api/revalidate',
      'https://b.test/api/revalidate',
    ]);
    for (const [, init] of fetchMock.mock.calls) {
      expect(init).toMatchObject({
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-revalidate-secret': 's3cret' },
        body: JSON.stringify({ tags: [CACHE_TAGS.products, CACHE_TAGS.gallery] }),
      });
    }
  });

  it('repite el aviso cuando ya terminaron las lecturas que estaban en curso', () => {
    setup('s3cret', ['https://a.test']).revalidate(CACHE_TAGS.products);
    vi.advanceTimersByTime(8_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(2_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({ body: JSON.stringify({ tags: [CACHE_TAGS.products] }) });

    vi.advanceTimersByTime(60_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('no registra advertencias cuando la web responde bien', async () => {
    setup('s3cret', ['https://a.test']).revalidate(CACHE_TAGS.products);
    await new Promise((resolve) => setImmediate(resolve));

    expect(warn).not.toHaveBeenCalled();
  });

  it('solo advierte si la web responde con error', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));

    setup('s3cret', ['https://a.test']).revalidate(CACHE_TAGS.products);

    await vi.waitFor(() => expect(warn).toHaveBeenCalledWith('La web https://a.test respondió 401 al regenerar'));
  });

  it('solo advierte si no se puede llegar a la web, sin lanzar errores', async () => {
    fetchMock.mockRejectedValue(new Error('sin conexión'));
    const service = setup('s3cret', ['https://a.test']);

    expect(() => service.revalidate(CACHE_TAGS.products)).not.toThrow();

    await vi.waitFor(() => expect(warn).toHaveBeenCalledWith('No se pudo avisar a https://a.test: sin conexión'));
  });
});
