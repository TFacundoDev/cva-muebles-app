import { expect, test } from '@playwright/test';
import { MOCK_FAVORITE_PRODUCT, mockAccountApi } from './account-mocks';
import { trackRuntimeErrors } from './helpers';
import { CUSTOMER_TOKEN, seedDevSession } from './mock-api';

test('Invitado en /mi-cuenta redirige a /ingresar y tras login dev aterriza en /mi-cuenta', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);
  await mockAccountApi(page, 'Ana Cliente');

  await page.goto('/mi-cuenta');
  await expect(page).toHaveURL(/\/ingresar\?next=(%2F|\/)mi-cuenta$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Ingresar' })).toBeVisible();

  await page.fill('#dev-email', 'cliente@example.com');
  await page.fill('#dev-name', 'Ana Cliente');
  await page.getByRole('button', { name: 'Entrar' }).click();

  await expect(page).toHaveURL(/\/mi-cuenta$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Ana Cliente' })).toBeVisible();
  await expect(page.getByRole('tab', { name: /Mis favoritos \(1\)/i })).toBeVisible();

  assertNoErrors();
});

test('Tab Mis favoritos muestra productos guardados y permite quitar favorito', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);
  await seedDevSession(page, CUSTOMER_TOKEN);
  const state = await mockAccountApi(page);

  await page.goto('/mi-cuenta');
  await expect(page.getByRole('heading', { level: 1, name: 'Lucía Cliente' })).toBeVisible();
  await expect(page.getByText('Tenés 1 mueble guardado.')).toBeVisible();
  await expect(page.getByRole('link', { name: MOCK_FAVORITE_PRODUCT.name })).toBeVisible();

  const waLink = page.getByRole('link', { name: /Consultar mis favoritos por WhatsApp/i });
  await expect(waLink).toBeVisible();
  await expect(waLink).toHaveAttribute('href', /^https:\/\/wa\.me\/.*Mesa%20Roble%20Macizo/i);

  const removeFavBtn = page.getByRole('button', {
    name: `Quitar ${MOCK_FAVORITE_PRODUCT.name} de favoritos`,
  });
  await expect(removeFavBtn).toHaveAttribute('aria-pressed', 'true');
  await removeFavBtn.click();

  await expect.poll(() => state.deleteFavoriteCalls).toEqual([MOCK_FAVORITE_PRODUCT.id]);
  await expect(page.getByRole('heading', { level: 2, name: 'Todavía no guardaste favoritos' })).toBeVisible();

  assertNoErrors();
});

test('Tab Mi perfil actualiza displayName vía PATCH /me y muestra confirmación', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);
  await seedDevSession(page, CUSTOMER_TOKEN);
  const state = await mockAccountApi(page, 'Lucía Cliente');

  await page.goto('/mi-cuenta');
  await page.getByRole('tab', { name: 'Mi perfil' }).click();

  const nameInput = page.getByLabel(/Nombre visible/i);
  await expect(nameInput).toHaveValue('Lucía Cliente');

  await nameInput.fill('Lucía Gómez');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();

  await expect.poll(() => state.patchCalls).toEqual([{ displayName: 'Lucía Gómez' }]);
  await expect(page.getByText('Nombre actualizado correctamente.')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Lucía Gómez' })).toBeVisible();

  assertNoErrors();
});

test('Tab Mis fotos muestra estados En revisión, Publicada y Oculta', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);
  await seedDevSession(page, CUSTOMER_TOKEN);
  await mockAccountApi(page);

  await page.goto('/mi-cuenta');
  await page.getByRole('tab', { name: /Mis fotos \(3\)/i }).click();

  await expect(page.getByText('Subiste 3 fotos.')).toBeVisible();
  await expect(page.getByText('En revisión')).toBeVisible();
  await expect(page.getByText('Publicada')).toBeVisible();
  await expect(page.getByText('Oculta', { exact: true })).toBeVisible();

  assertNoErrors();
});

test('Las secciones de mi cuenta entran en un celular sin desplazarse', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await seedDevSession(page, CUSTOMER_TOKEN);
  await mockAccountApi(page);

  await page.goto('/mi-cuenta');
  const tabs = page.getByRole('tablist', { name: 'Secciones de mi cuenta' });
  await expect(tabs.getByRole('tab')).toHaveCount(3);
  for (const tab of await tabs.getByRole('tab').all()) await expect(tab).toBeInViewport({ ratio: 1 });
  expect(await tabs.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);

  assertNoErrors();
});
