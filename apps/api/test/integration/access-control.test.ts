import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { call, newCustomer, OWNER } from '../support/client.js';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
type Route = [Method, string];

/** Routes any signed-in person can use. */
const SIGNED_IN_ROUTES: Route[] = [
  ['GET', '/me'],
  ['PATCH', '/me'],
  ['DELETE', '/me'],
  ['POST', '/me/avatar/upload-url'],
  ['POST', '/me/avatar'],
  ['DELETE', '/me/avatar'],
  ['GET', '/me/favorites'],
  ['PUT', '/me/favorites/:productId'],
  ['DELETE', '/me/favorites/:productId'],
  ['GET', '/gallery/mine'],
  ['POST', '/gallery/upload-url'],
  ['POST', '/gallery'],
  ['DELETE', '/gallery/mine/:id'],
];

const OWNER_ROUTES: Route[] = [
  ['GET', '/admin/users'],
  ['GET', '/admin/users/:id'],
  ['PATCH', '/admin/users/:id'],
  ['DELETE', '/admin/users/:id'],
  ['POST', '/admin/categories'],
  ['PATCH', '/admin/categories/:id'],
  ['DELETE', '/admin/categories/:id'],
  ['GET', '/admin/products'],
  ['GET', '/admin/products/:id'],
  ['POST', '/admin/products'],
  ['PATCH', '/admin/products/:id'],
  ['DELETE', '/admin/products/:id'],
  ['POST', '/admin/products/:productId/images/upload-url'],
  ['POST', '/admin/products/:productId/images'],
  ['PUT', '/admin/products/:productId/images/order'],
  ['DELETE', '/admin/products/:productId/images/:imageId'],
  ['GET', '/admin/model-capabilities'],
  ['POST', '/admin/products/:id/model/upload-url'],
  ['POST', '/admin/products/:id/model'],
  ['GET', '/admin/products/:id/model'],
  ['POST', '/admin/products/:id/model/poster'],
  ['DELETE', '/admin/products/:id/model'],
  ['GET', '/admin/gallery'],
  ['GET', '/admin/gallery/counts'],
  ['PATCH', '/admin/gallery/:id'],
  ['DELETE', '/admin/gallery/:id'],
  ['PATCH', '/admin/settings'],
  ['POST', '/admin/settings/logo/upload-url'],
  ['POST', '/admin/settings/logo'],
  ['DELETE', '/admin/settings/logo'],
  ['POST', '/admin/backup'],
];

const PROTECTED_ROUTES = [...SIGNED_IN_ROUTES, ...OWNER_ROUTES];

/** Fills every path parameter with an id that looks real but matches nothing. */
const concrete = (path: string): string => path.replace(/:\w+/g, '00000000-0000-4000-8000-000000000000');

/**
 * The tables above are written by hand, so a new route could be added without any
 * access test. This reads the decorators from the sources to catch that case.
 */
async function declaredRoutes(): Promise<string[]> {
  const src = fileURLToPath(new URL('../../src/', import.meta.url));
  const files = (await readdir(src, { recursive: true })).filter((file) => /\.(controller|module)\.ts$/.test(file));
  const routes: string[] = [];
  for (const file of files) {
    // Everything after a @Controller belongs to it until the next one.
    const [, ...controllers] = (await readFile(src + file, 'utf8')).split(/^@Controller\(/m);
    for (const controller of controllers) {
      const prefix = /^'([^']*)'/.exec(controller)?.[1] ?? '';
      for (const [, verb, path = ''] of controller.matchAll(/^\s*@(Get|Post|Put|Patch|Delete)\((?:'([^']*)')?\)/gm)) {
        routes.push(`${verb.toUpperCase()} /${[prefix, path].filter(Boolean).join('/')}`);
      }
    }
  }
  return routes;
}

describe('Control de acceso', () => {
  const customer = newCustomer();

  it.each(PROTECTED_ROUTES)('%s %s sin token responde 401', async (method, path) => {
    const { status, data } = await call(method, concrete(path));

    expect(status).toBe(401);
    expect(data).toEqual({ statusCode: 401, message: 'Tenés que iniciar sesión' });
  });

  it.each(PROTECTED_ROUTES)('%s %s con un token mal formado responde 401', async (method, path) => {
    const { status, data } = await call(method, concrete(path), { token: 'esto-no-es-un-token' });

    expect(status).toBe(401);
    expect(data).toMatchObject({ statusCode: 401 });
  });

  it.each(OWNER_ROUTES)('%s %s con la sesión de una clienta responde 403', async (method, path) => {
    const { status, data } = await call(method, concrete(path), { token: customer.token });

    expect(status).toBe(403);
    expect(data).toEqual({ statusCode: 403, message: 'Esta sección es solo para el dueño del negocio' });
  });

  it.each([
    ['sin email', `dev.${Buffer.from('{"name":"Nadie"}').toString('base64url')}`],
    ['con contenido que no es JSON', 'dev.bm8tZXMtanNvbg'],
    ['vacío después del prefijo', 'dev.'],
  ])('un token %s responde 401', async (_case, token) => {
    expect((await call('GET', '/me', { token })).status).toBe(401);
  });

  it('el token del dueño sí entra a una sección del dueño', async () => {
    expect((await call('GET', '/admin/gallery/counts', { token: OWNER })).status).toBe(200);
  });

  it('todas las rutas de /admin y /me declaradas en el código están en la tabla', async () => {
    const declared = (await declaredRoutes()).filter((route) => /^\w+ \/(admin|me)(\/|$)/.test(route));
    const covered = PROTECTED_ROUTES.map(([method, path]) => `${method} ${path}`);

    // Guards against a parser that silently finds nothing.
    expect(declared.length).toBeGreaterThan(30);
    expect(declared.filter((route) => !covered.includes(route))).toEqual([]);
  });

  it.each(['/products', '/products/facets', '/categories', '/gallery', '/settings/public', '/health'])(
    'GET %s es público y responde 200 sin token',
    async (path) => {
      expect((await call<unknown>('GET', path)).status).toBe(200);
    },
  );
});
