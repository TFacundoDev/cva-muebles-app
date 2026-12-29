import { expect, test } from '@playwright/test';
import { trackRuntimeErrors } from './helpers';

// Mientras una página llega por partes (las que tienen loading.tsx) puede haber
// por un momento una copia oculta del contenido. Por eso se busca por rol, que
// ignora lo oculto: un selector CSS encuentra las dos copias y la prueba falla.

test('Home (/) renderiza estructura principal sin errores', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);

  const response = await page.goto('/');
  expect(response?.status()).toBe(200);

  await expect(page.getByRole('banner')).toContainText('CVA Muebles');
  await expect(page.getByRole('navigation', { name: 'Principal' })).toBeVisible();
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toBeVisible();
  await expect(heading).not.toBeEmpty();

  await expect(page.getByText('Muebles en 3D', { exact: true })).toBeVisible();
  await expect(page.getByText('Probalo en tu casa', { exact: true })).toBeVisible();
  await expect(page.getByText('Principalmente eucalipto', { exact: true })).toBeVisible();
  await expect(page.getByText('Visitá el local', { exact: true })).toBeVisible();
  await expect(page.getByRole('contentinfo')).toBeVisible();

  assertNoErrors();
});

test('Navegación desde header a Catálogo (/muebles) y búsqueda', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);

  await page.goto('/');
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Catálogo' }).click();

  await expect(page).toHaveURL(/\/muebles$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Catálogo' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Ruta' })).toBeVisible();
  const filters = page.getByRole('complementary', { name: 'Filtros' });
  await expect(filters.getByRole('link', { name: 'Todos' })).toBeVisible();
  await expect(filters.getByRole('link', { name: 'Solo con modelo 3D' })).toBeVisible();

  const searchBox = page.getByRole('searchbox', { name: 'Buscar un mueble' });
  await searchBox.fill('mesa');
  const submitButton = page.getByRole('button', { name: 'Buscar', exact: true });
  if (await submitButton.isVisible()) {
    await submitButton.click();
  } else {
    await searchBox.press('Enter');
  }

  await expect(page).toHaveURL(/\/muebles\?q=mesa/);

  assertNoErrors();
});

test('Ficha con varias fotos: se pasan con las miniaturas y deslizando', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);

  await page.goto('/muebles/mesas/prueba-fotos');
  await expect(page.getByRole('button', { name: /^Ver foto/ })).toHaveCount(3);
  await page.getByRole('button', { name: 'Ver foto 3' }).click();
  await expect(page.getByText('Foto 3 de 3')).toBeAttached();
  await expect(page.getByRole('img', { name: 'Prueba fotos, foto 3' })).toBeInViewport({ ratio: 0.9 });

  await page.getByTestId('photo-track').evaluate((track) => track.scrollTo({ left: track.clientWidth }));
  await expect(page.getByRole('button', { name: 'Ver foto 2' })).toHaveAttribute('aria-pressed', 'true');

  assertNoErrors();
});

test('Galería (/galeria) muestra encabezado, filtros y link para subir foto', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);

  await page.goto('/galeria');
  await expect(page.getByRole('heading', { level: 1, name: 'Galería de clientes' })).toBeVisible();

  const categoryNav = page.getByRole('navigation', { name: 'Filtrar por categoría' });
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
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Contacto' }).click();

  await expect(page).toHaveURL(/\/contacto$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Visitá el taller o escribinos' })).toBeVisible();
  await expect(page.getByText('¿Querés un mueble con tus medidas?', { exact: true })).toBeVisible();

  assertNoErrors();
});
