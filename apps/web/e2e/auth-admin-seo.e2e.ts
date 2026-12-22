import { expect, test } from '@playwright/test';
import { trackRuntimeErrors } from './helpers';

test('Ingresar (/ingresar) muestra heading y botón de acceso', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);

  await page.goto('/ingresar');
  await expect(page.getByRole('heading', { level: 1, name: 'Ingresar' })).toBeVisible();

  const authButton = page.getByRole('button', { name: /Continuar con Google|Entrar/i });
  await expect(authButton.first()).toBeVisible();

  assertNoErrors();
});

test('Admin Login (/admin/login) muestra aside, link a la tienda y formulario', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);

  await page.goto('/admin/login');
  await expect(page.locator('aside')).toContainText('CVA · Panel');

  const storeLink = page.getByRole('link', { name: 'Ver la tienda' });
  await expect(storeLink).toBeVisible();
  await expect(storeLink).toHaveAttribute('href', '/');

  await expect(page.getByRole('heading', { level: 1, name: 'Ingresar al panel' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Continuar con Google|Entrar|Ingresar/i }).first()).toBeVisible();

  assertNoErrors();
});

test('Página 404 (/ruta-inexistente-e2e) retorna 404 y links de recuperación', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page, { allow404: true });

  const response = await page.goto('/ruta-inexistente-e2e');
  expect(response?.status()).toBe(404);

  await expect(page.getByRole('heading', { level: 1, name: 'No encontramos esa página' })).toBeVisible();

  const catalogLink = page.getByRole('link', { name: 'Ver el catálogo' });
  await expect(catalogLink).toBeVisible();
  await expect(catalogLink).toHaveAttribute('href', '/muebles');

  const homeLink = page.getByRole('link', { name: 'Ir al inicio' });
  await expect(homeLink).toBeVisible();
  await expect(homeLink).toHaveAttribute('href', '/');

  assertNoErrors();
});

test('SEO: /robots.txt y /sitemap.xml responden 200 con contenido esperado', async ({ request }) => {
  const robotsResponse = await request.get('/robots.txt');
  expect(robotsResponse.status()).toBe(200);
  const robotsText = await robotsResponse.text();
  expect(robotsText).toContain('Disallow: /admin');

  const sitemapResponse = await request.get('/sitemap.xml');
  expect(sitemapResponse.status()).toBe(200);
  const sitemapText = await sitemapResponse.text();
  expect(sitemapText).toContain('<urlset');
});
