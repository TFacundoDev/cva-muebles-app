import { call, OWNER } from '../support/client.js';

describe('Errores de la API', () => {
  it('un JSON con datos inválidos da 400 y dice qué campo está mal', async () => {
    const { status, data } = await call('POST', '/admin/categories', { token: OWNER, body: { name: '' } });

    expect(status).toBe(400);
    expect(data).toMatchObject({ statusCode: 400, message: 'Revisá los datos enviados' });
    expect(data.details?.[0]).toMatch(/^name: /);
  });

  it('una ruta que no existe da 404 con el mismo formato de error', async () => {
    const { status, data } = await call('GET', '/no-existe');

    expect(status).toBe(404);
    expect(data).toEqual({ statusCode: 404, message: expect.any(String) });
  });
});
