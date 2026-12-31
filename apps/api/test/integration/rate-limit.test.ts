import { call, newCustomer, randomIp } from '../support/client.js';

const TOO_MANY = { statusCode: 429, message: 'Demasiados intentos seguidos. Esperá un minuto y probá de nuevo' };

/** Repeats a request one after another and returns every status, so the exact cut-off is visible. */
async function statuses(times: number, request: () => Promise<{ status: number }>): Promise<number[]> {
  const result: number[] = [];
  for (let i = 0; i < times; i++) result.push((await request()).status);
  return result;
}

describe('Límite de pedidos por IP', () => {
  it('borrar la cuenta se corta al sexto pedido en un minuto, sin afectar a otra IP', async () => {
    const ip = randomIp();
    const { token } = newCustomer();
    const remove = () => call('DELETE', '/me', { token, ip });

    expect(await statuses(5, remove)).toEqual(Array(5).fill(204));
    const blocked = await remove();

    expect(blocked.status).toBe(429);
    expect(blocked.data).toEqual(TOO_MANY);
    expect((await call('DELETE', '/me', { token })).status).toBe(204);
  });

  it('pedir subidas de avatar se corta al undécimo pedido en un minuto, sin afectar a otra IP', async () => {
    const ip = randomIp();
    const { token } = newCustomer();
    const body = { contentType: 'image/jpeg', sizeBytes: 1000 };
    const ask = () => call('POST', '/me/avatar/upload-url', { token, ip, body });

    expect(await statuses(10, ask)).toEqual(Array(10).fill(201));
    const blocked = await ask();

    expect(blocked.status).toBe(429);
    expect(blocked.data).toEqual(TOO_MANY);
    expect((await call('POST', '/me/avatar/upload-url', { token, body })).status).toBe(201);
  });

  it('el límite de una ruta no bloquea otras rutas de la misma IP', async () => {
    const ip = randomIp();
    const { token } = newCustomer();
    await statuses(6, () => call('DELETE', '/me', { token, ip }));

    expect((await call<unknown>('GET', '/me', { token, ip })).status).toBe(200);
  });

  // 300 per minute is the general limit, so one more than that proves the reads are exempt.
  it.each(['/products', '/products/facets', '/categories', '/gallery', '/settings/public', '/health'])(
    'leer %s no tiene límite',
    async (path) => {
      const ip = randomIp();

      const result = await statuses(301, () => call<unknown>('GET', path, { ip }));

      expect(result.filter((status) => status !== 200)).toEqual([]);
    },
    60_000,
  );
});
