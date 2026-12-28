import { expect, type Page, test } from '@playwright/test';
import { MOCK_SETTINGS, mockAdminApi } from './admin-mocks';
import { trackRuntimeErrors } from './helpers';

const PREVIEW_FRAME = 'iframe[title="Vista previa del producto en la tienda"]';

const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });

async function expectNoHorizontalOverflow(page: Page) {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
    .toBeLessThanOrEqual(0);
}

test('El enlace "Panel del dueño" del pie lleva al panel', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);
  const api = await mockAdminApi(page);

  await page.goto('/');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Panel del dueño' }).click();

  await expect(page).toHaveURL(/\/admin$/);
  await expect(title(page, 'Resumen')).toBeVisible();

  api.verify();
  assertNoErrors();
});

test('Productos: los filtros quedan en la URL y se mantienen al volver de un producto', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);
  const api = await mockAdminApi(page);
  const search = page.getByRole('searchbox', { name: 'Buscar producto' });
  const drafts = page.getByRole('group', { name: 'Estado' }).getByRole('button', { name: /^Borradores/ });
  const link = (name: string) => page.getByRole('main').getByRole('link', { name, exact: true });

  await page.goto('/admin/productos');
  await search.fill('mesa');
  await drafts.click();
  await page.getByRole('combobox', { name: /^Categoría/ }).selectOption('mesas');

  const filtered = /\/admin\/productos\?q=mesa&estado=borrador&categoria=mesas$/;
  await expect(page).toHaveURL(filtered);
  await expect(link('Mesa de luz')).toBeVisible();
  await expect(link('Mesa Roble Macizo')).toHaveCount(0);

  await link('Mesa de luz').click();
  await expect(title(page, 'Mesa de luz')).toBeVisible();
  await page.goBack();

  await expect(page).toHaveURL(filtered);
  await expect(search).toHaveValue('mesa');
  await expect(drafts).toHaveAttribute('aria-pressed', 'true');
  await expect(link('Mesa Roble Macizo')).toHaveCount(0);

  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(page).toHaveURL(/\/admin\/productos$/);
  await expect(link('Mesa Roble Macizo')).toBeVisible();
  await expect(link('Silla Algarrobo')).toBeVisible();

  api.verify();
  assertNoErrors();
});

test('Editor: el nombre sin guardar se ve en la vista previa y salir pide confirmación', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);
  const api = await mockAdminApi(page);
  const name = page.getByLabel('Nombre', { exact: true });

  await page.goto('/admin/productos/prod-mesa-roble');
  await name.fill('Mesa sin guardar');
  await page.getByRole('tab', { name: 'Ficha' }).click();
  await expect(page.frameLocator(PREVIEW_FRAME).locator('h1')).toHaveText('Mesa sin guardar');

  await page.getByRole('main').getByRole('link', { name: 'Productos', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Tenés cambios sin guardar' });
  await dialog.getByRole('button', { name: 'Seguir editando' }).click();

  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/admin\/productos\/prod-mesa-roble$/);
  await expect(name).toHaveValue('Mesa sin guardar');

  api.verify();
  assertNoErrors();
});

const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const photos = (...names: string[]) => names.map((name) => ({ name, mimeType: 'image/png', buffer: PIXEL }));

async function fillNewProduct(page: Page) {
  await page.goto('/admin/productos/nuevo');
  await page.getByLabel('Nombre', { exact: true }).fill('Mesa nueva');
  await page.getByLabel('Categoría').selectOption({ label: 'Mesas' });
  await page.getByLabel('Elegir fotos').setInputFiles(photos('frente.png', 'costado.png', 'detalle.png'));
}

test('Producto nuevo: se eligen varias fotos, se ven en la ficha y se suben al guardar', async ({ page }) => {
  // La vista previa enlaza a la ficha pública del mueble, que todavía no existe: Next puede precargarla y dar 404.
  const assertNoErrors = trackRuntimeErrors(page, { allow404: true });
  const api = await mockAdminApi(page);

  await fillNewProduct(page);
  await page.getByRole('button', { name: 'Borrar foto 3' }).click();
  await expect(page.getByRole('img', { name: /^Foto \d$/ })).toHaveCount(2);

  await page.getByRole('tab', { name: 'Ficha' }).click();
  const ficha = page.frameLocator(PREVIEW_FRAME);
  await expect(ficha.getByRole('button', { name: /^Ver foto/ })).toHaveCount(2);
  const cover = ficha.getByRole('img', { name: 'Mesa nueva', exact: true });
  await expect.poll(() => cover.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Guardar y seguir' }).click();
  await expect(page).toHaveURL(/\/admin\/productos\/prod-nuevo#modelo$/);

  await expect(page.getByRole('button', { name: /Subir archivo \.glb/ })).toBeVisible();
  await page
    .getByLabel('Elegir archivo .glb')
    .setInputFiles({ name: 'mesa.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from('glTF') });
  await expect(page.getByText('El archivo está dañado.')).toBeVisible();

  const image = ['POST /admin/products/prod-nuevo/images/upload-url', 'PUT /subida', 'POST /admin/products/prod-nuevo/images'];
  expect(api.writes.map(({ method, path }) => `${method} ${path}`)).toEqual([
    'POST /admin/products',
    ...image,
    ...image,
    'POST /admin/products/prod-nuevo/model/upload-url',
    'PUT /subida',
    'POST /admin/products/prod-nuevo/model',
  ]);
  assertNoErrors();
});

test('Producto nuevo: si una foto no se sube, se avisa y las demás quedan', async ({ page }) => {
  await mockAdminApi(page);
  let first = true;
  await page.route('**/admin/products/prod-nuevo/images', async (route) => {
    if (!first || route.request().method() !== 'POST') return route.fallback();
    first = false;
    await route.abort();
  });

  await page.setViewportSize({ width: 360, height: 780 });
  await fillNewProduct(page);
  await expectNoHorizontalOverflow(page);
  await page.getByRole('button', { name: 'Guardar y seguir' }).click();

  await expect(page).toHaveURL(/\/admin\/productos\/prod-nuevo#fotos$/);
  await expect(page.getByText('Una foto no se pudo subir.')).toBeVisible();
  await expect(page.getByRole('img', { name: /^Foto \d$/ })).toHaveCount(2);
});

test('Categorías: reordenar guarda el orden nuevo', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);
  const api = await mockAdminApi(page);
  const names = page.getByRole('main').locator('ol h3');

  await page.goto('/admin/categorias');
  await expect(names).toHaveText(['Mesas', 'Sillas', 'Estantes']);
  await page.getByRole('button', { name: 'Mover Sillas antes' }).click();

  await expect(names).toHaveText(['Sillas', 'Mesas', 'Estantes']);
  await expect(page.getByRole('button', { name: 'Mover Sillas antes' })).toBeFocused();
  api.verify([
    { method: 'PATCH', path: '/admin/categories/cat-sillas', body: { sortOrder: 0 } },
    { method: 'PATCH', path: '/admin/categories/cat-mesas', body: { sortOrder: 1 } },
  ]);
  assertNoErrors();
});

test('Categorías: una con muebles no se borra, ofrece verlos', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);
  const api = await mockAdminApi(page);

  await page.goto('/admin/categorias');
  await expect(page.getByRole('link', { name: '2 muebles' })).toBeVisible();
  await page.getByRole('button', { name: 'Borrar Mesas' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Ver muebles' }).click();

  await expect(page).toHaveURL(/\/admin\/productos\?categoria=mesas$/);
  await expect(title(page, 'Productos')).toBeVisible();

  api.verify();
  assertNoErrors();
});

test('Galería: al aprobar una foto pasa a la siguiente y baja el contador', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);
  const api = await mockAdminApi(page);
  const pending = page.getByRole('group', { name: 'Estado de las fotos' }).getByRole('button', { name: /^Pendientes/ });

  await page.goto('/admin/galeria');
  await expect(pending).toHaveText(/Pendientes\s*2/);
  await page.getByRole('button', { name: 'Ampliar la foto de Ana' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Mesa Roble Macizo' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Aprobar' }).click();

  await expect(dialog.getByRole('heading', { name: 'Silla Algarrobo' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Cerrar la foto' }).click();
  await expect(pending).toHaveText(/Pendientes\s*1/);

  api.verify([{ method: 'PATCH', path: '/admin/gallery/ana', body: { status: 'approved' } }]);
  assertNoErrors();
});

test('Ajustes: limpia el número pegado, frena un link malo y guarda lo correcto', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);
  const api = await mockAdminApi(page);
  const number = page.getByLabel('Número', { exact: true });
  const link = page.getByLabel('Link de “Cómo llegar”');
  const save = page.getByRole('button', { name: 'Guardar cambios' });

  await page.goto('/admin/ajustes');
  await number.fill('+54 9 379 412-3456');
  await expect(number).toHaveValue('5493794123456');

  await link.fill('maps.google.com');
  await save.click();
  await expect(page.getByText('Pegá un link que empiece con https://')).toBeVisible();
  await expect(link).toHaveAttribute('aria-invalid', 'true');
  await expect(link).toBeFocused();
  api.verify();

  await link.fill('https://maps.app.goo.gl/taller');
  await save.click();
  await expect(page.getByText('Cambios guardados.')).toBeVisible();
  await expect(save).toHaveCount(0);

  api.verify([
    {
      method: 'PATCH',
      path: '/admin/settings',
      body: { ...MOCK_SETTINGS, whatsappNumber: '5493794123456', mapLink: 'https://maps.app.goo.gl/taller' },
    },
  ]);
  assertNoErrors();
});

test('Usuarios: se busca sin tildes y se filtra por fotos', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);
  const api = await mockAdminApi(page);
  const rows = page.getByRole('list', { name: 'Usuarios' }).getByRole('listitem');
  const search = page.getByRole('searchbox', { name: 'Buscar por nombre o email' });

  await page.goto('/admin/usuarios');
  await expect(rows).toHaveCount(2);

  await search.fill('lucia');
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('Lucía Fernández');

  await search.fill('');
  await page
    .getByRole('group', { name: 'Filtrar usuarios' })
    .getByRole('button', { name: /^Con fotos/ })
    .click();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('3 fotos');

  api.verify();
  assertNoErrors();
});

test('Usuarios: se edita el nombre y se borra desde su ficha', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);
  const api = await mockAdminApi(page);
  const rows = page.getByRole('list', { name: 'Usuarios' }).getByRole('listitem');
  const dialog = page.getByRole('dialog');

  await page.goto('/admin/usuarios/user-lucia');
  await page.getByRole('button', { name: 'Editar' }).click();
  await dialog.getByLabel('Nombre').fill('Lucía Ruiz');
  await dialog.getByRole('button', { name: 'Guardar' }).click();
  await expect(title(page, 'Lucía Ruiz')).toBeVisible();

  await page.getByRole('button', { name: 'Borrar' }).click();
  await dialog.getByRole('button', { name: 'Borrar' }).click();
  await expect(page).toHaveURL(/\/admin\/usuarios$/);
  await expect(rows).toHaveCount(1);

  const path = '/admin/users/user-lucia';
  expect(api.writes).toEqual([
    { method: 'PATCH', path, body: { displayName: 'Lucía Ruiz' } },
    { method: 'DELETE', path, body: null },
  ]);
  assertNoErrors();
});

test('Usuarios: tocar un nombre abre su ficha con fecha, fotos y favoritos', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);
  const api = await mockAdminApi(page);

  await page.goto('/admin/usuarios');
  await page.getByRole('link', { name: 'Lucía Fernández' }).click();

  await expect(title(page, 'Lucía Fernández')).toBeVisible();
  await expect(page.getByText('Registrado el 15 de marzo de 2026')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Fotos' }).getByRole('listitem')).toHaveCount(1);
  await page.getByRole('list', { name: 'Favoritos' }).getByRole('link').click();
  await expect(title(page, 'Mesa Roble Macizo')).toBeVisible();

  api.verify();
  assertNoErrors();
});

test('Ajustes: el mapa se agranda y el logo se sube solo', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);
  const api = await mockAdminApi(page);

  await page.goto('/admin/ajustes');
  await page.getByRole('button', { name: 'Agrandar mapa' }).click();
  await expect(page.getByRole('dialog').locator('iframe[title="Mapa grande"]')).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page
    .getByLabel('Imagen del logo')
    .setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from('logo') });
  await expect(page.getByRole('button', { name: 'Cambiar logo' })).toBeVisible();

  expect(api.writes.map(({ method, path }) => `${method} ${path}`)).toEqual([
    'POST /admin/settings/logo/upload-url',
    'PUT /subida',
    'POST /admin/settings/logo',
  ]);
  assertNoErrors();
});

test('El título queda a la misma altura en todas las pestañas del panel', async ({ page }) => {
  const api = await mockAdminApi(page);
  const tops: Record<string, number> = {};

  for (const [path, heading] of [
    ['/admin', 'Resumen'],
    ['/admin/productos', 'Productos'],
    ['/admin/categorias', 'Categorías'],
    ['/admin/galeria', 'Galería'],
    ['/admin/ajustes', 'Ajustes del local'],
    ['/admin/usuarios', 'Usuarios'],
  ]) {
    await page.goto(path);
    await expect(title(page, heading)).toBeVisible();
    tops[heading] = Math.round((await title(page, heading).boundingBox())?.y ?? -1);
  }

  expect(new Set(Object.values(tops)).size, JSON.stringify(tops)).toBe(1);
  api.verify();
});

test('El panel no se desborda a lo ancho en un celular de 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const assertNoErrors = trackRuntimeErrors(page);
  const api = await mockAdminApi(page);
  const main = page.getByRole('main');
  const screens: [path: string, heading: string, loaded: () => ReturnType<Page['getByText']>][] = [
    ['/admin', 'Resumen', () => main.getByText('Fotos por revisar').first()],
    ['/admin/productos', 'Productos', () => main.getByRole('link', { name: 'Silla Algarrobo', exact: true })],
    ['/admin/productos/prod-mesa-roble', 'Mesa Roble Macizo', () => main.getByLabel('Nombre', { exact: true })],
    ['/admin/categorias', 'Categorías', () => main.getByRole('link', { name: '2 muebles' })],
    ['/admin/galeria', 'Galería', () => main.getByRole('button', { name: 'Ampliar la foto de Ana' })],
    ['/admin/ajustes', 'Ajustes del local', () => main.getByLabel('Número', { exact: true })],
    ['/admin/usuarios', 'Usuarios', () => main.getByText('Lucía Fernández')],
    ['/admin/usuarios/user-lucia', 'Lucía Fernández', () => main.getByRole('list', { name: 'Favoritos' })],
  ];

  for (const [path, heading, loaded] of screens) {
    await test.step(path, async () => {
      await page.goto(path);
      await expect(title(page, heading)).toBeVisible();
      await expect(loaded()).toBeVisible();
      await expectNoHorizontalOverflow(page);
    });
  }

  api.verify();
  assertNoErrors();
});
