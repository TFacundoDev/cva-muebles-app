import { expect, test } from '@playwright/test';
import { expectNoHorizontalOverflow, trackRuntimeErrors } from './helpers';

test('El menú del encabezado lleva a las secciones', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);
  const menu = page.getByRole('navigation', { name: 'Menú' });
  const openMenu = page.getByRole('button', { name: 'Abrir menú' });

  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Principal' })).toBeHidden();
  await openMenu.click();
  await menu.getByRole('link', { name: 'Catálogo' }).click();
  await expect(page).toHaveURL(/\/muebles$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Catálogo' })).toBeVisible();
  await expect(menu).toBeHidden();

  await openMenu.click();
  await menu.getByRole('link', { name: 'Contacto' }).click();
  await expect(page).toHaveURL(/\/contacto$/);
  await expect(menu).toBeHidden();

  assertNoErrors();
});

test('Los filtros del catálogo se despliegan y se pueden usar', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);

  await page.goto('/muebles');
  const filters = page.getByRole('main').getByRole('group');
  const only3d = filters.getByRole('link', { name: 'Solo con modelo 3D' });
  await expect(only3d).toBeHidden();

  // <summary> has no role of its own that can be queried.
  await filters.locator('summary').click();
  await only3d.click();

  await expect(page).toHaveURL(/\/muebles\?con3d=1$/);

  assertNoErrors();
});

test('La ficha deja a mano la consulta por WhatsApp', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);
  const contact = page.getByRole('main').getByRole('link', { name: 'Consultar por WhatsApp' });

  await page.goto('/muebles/mesas/mesa-roble-macizo');
  await expect(contact.first()).toHaveAttribute('href', /^https:\/\/wa\.me\//);

  // Once the main button scrolls away, the bottom bar takes over.
  await page.getByRole('contentinfo').scrollIntoViewIfNeeded();
  await expect(contact.last()).toBeInViewport();

  assertNoErrors();
});

const PUBLIC_PATHS = [
  '/',
  '/muebles',
  '/muebles/mesas/mesa-roble-macizo',
  '/muebles/mesas/prueba-fotos',
  '/muebles/mesas/prueba-mueble',
  '/galeria',
  '/galeria/subir',
  '/contacto',
  '/ingresar',
  '/privacidad',
];

test('Las páginas públicas no se desplazan hacia los costados', async ({ page }) => {
  for (const path of PUBLIC_PATHS) {
    await test.step(path, async () => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectNoHorizontalOverflow(page);
    });
  }
});
