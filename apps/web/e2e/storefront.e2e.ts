import { expect, test } from '@playwright/test';
import { trackRuntimeErrors } from './helpers';

test('Home (/) renderiza estructura principal sin errores', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);

  const response = await page.goto('/');
  expect(response?.status()).toBe(200);

  await expect(page.locator('header')).toContainText('CVA Muebles');
  await expect(page.locator('nav[aria-label="Principal"]')).toBeVisible();
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toBeVisible();
  await expect(heading).not.toBeEmpty();

  await expect(page.getByText('Modelo 3D de cada mueble', { exact: true })).toBeVisible();
  await expect(page.getByText('Probalo en tu casa', { exact: true })).toBeVisible();
  await expect(page.getByText('Madera maciza', { exact: true })).toBeVisible();
  await expect(page.getByText('Visitá el local', { exact: true })).toBeVisible();
  await expect(page.locator('footer')).toBeVisible();

  assertNoErrors();
});

test('Navegación desde header a Catálogo (/muebles) y búsqueda', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);

  await page.goto('/');
  await page.locator('nav[aria-label="Principal"]').getByRole('link', { name: 'Catálogo' }).click();

  await expect(page).toHaveURL(/\/muebles$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Catálogo' })).toBeVisible();
  await expect(page.locator('nav[aria-label="Ruta"]')).toBeVisible();
  const filters = page.getByRole('complementary', { name: 'Filtros' });
  await expect(filters.getByRole('link', { name: 'Todos' })).toBeVisible();
  await expect(filters.getByRole('link', { name: 'Solo con modelo 3D' })).toBeVisible();

  await page.locator('#buscar-q').fill('mesa');
  const submitButton = page.locator('button[aria-label="Buscar"]');
  if (await submitButton.isVisible()) {
    await submitButton.click();
  } else {
    await page.locator('#buscar-q').press('Enter');
  }

  await expect(page).toHaveURL(/\/muebles\?q=mesa/);

  assertNoErrors();
});

test('Galería (/galeria) muestra encabezado, filtros y link para subir foto', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);

  await page.goto('/galeria');
  await expect(page.getByRole('heading', { level: 1, name: 'Galería de clientes' })).toBeVisible();

  const categoryNav = page.locator('nav[aria-label="Filtrar por categoría"]');
  await expect(categoryNav).toBeVisible();
  await expect(categoryNav.getByText('Todas', { exact: true })).toBeVisible();

  const uploadLink = page.locator('#contenido').getByRole('link', { name: 'Subir mi foto' });
  await expect(uploadLink).toBeVisible();
  await expect(uploadLink).toHaveAttribute('href', '/galeria/subir');

  assertNoErrors();
});

test('Navegación desde header a Contacto (/contacto)', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);

  await page.goto('/');
  await page.locator('nav[aria-label="Principal"]').getByRole('link', { name: 'Contacto' }).click();

  await expect(page).toHaveURL(/\/contacto$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Visitá el taller o escribinos' })).toBeVisible();
  await expect(page.getByText('¿Querés un mueble con tus medidas?', { exact: true })).toBeVisible();

  assertNoErrors();
});
