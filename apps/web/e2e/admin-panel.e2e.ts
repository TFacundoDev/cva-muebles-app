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

test('Categorías: reordenar guarda el orden nuevo', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);
  const api = await mockAdminApi(page);
  const names = page.getByRole('main').locator('ol h2');

  await page.goto('/admin/categorias');
  await expect(names).toHaveText(['Mesas', 'Sillas', 'Estantes']);
  await page.getByRole('button', { name: 'Subir Sillas' }).click();

  await expect(names).toHaveText(['Sillas', 'Mesas', 'Estantes']);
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
