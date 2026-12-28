import { expect, type Page, test } from '@playwright/test';
import { trackRuntimeErrors } from './helpers';

const API_ORIGIN = 'http://localhost:3001';
const DEV_TOKEN_KEY = 'cva.dev.token';
const MOCK_DEV_TOKEN = 'dev.eyJlbWFpbCI6ImNsaWVudGFAZXhhbXBsZS5jb20iLCJuYW1lIjoiTHVjXHUwMGVkYSBDbGllbnRlIn0';

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
};

// Tiny 1x1 transparent PNG so next/image renders offline without hitting /_next/image.
const INLINE_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

const MOCK_CATEGORY = {
  id: 'cat-mesas',
  name: 'Mesas',
  slug: 'mesas',
  sortOrder: 1,
};

const MOCK_FAVORITE_PRODUCT = {
  id: 'prod-mesa-roble',
  name: 'Mesa Roble Macizo',
  slug: 'mesa-roble-macizo',
  category: {
    id: MOCK_CATEGORY.id,
    name: MOCK_CATEGORY.name,
    slug: MOCK_CATEGORY.slug,
  },
  price: 450000,
  coverUrl: null,
  has3d: true,
  woods: ['Roble'],
  featured: true,
  status: 'published' as const,
};

const MOCK_MY_GALLERY = [
  {
    id: 'gal-1',
    imageUrl: INLINE_PNG,
    caption: 'Quedó increíble en el comedor',
    status: 'pending' as const,
    createdAt: '2026-02-10T12:00:00.000Z',
    product: {
      id: MOCK_FAVORITE_PRODUCT.id,
      name: MOCK_FAVORITE_PRODUCT.name,
      slug: MOCK_FAVORITE_PRODUCT.slug,
      categorySlug: MOCK_CATEGORY.slug,
    },
  },
  {
    id: 'gal-2',
    imageUrl: INLINE_PNG,
    caption: 'Aprobada para la galería',
    status: 'approved' as const,
    createdAt: '2026-02-05T12:00:00.000Z',
    product: {
      id: MOCK_FAVORITE_PRODUCT.id,
      name: MOCK_FAVORITE_PRODUCT.name,
      slug: MOCK_FAVORITE_PRODUCT.slug,
      categorySlug: MOCK_CATEGORY.slug,
    },
  },
  {
    id: 'gal-3',
    imageUrl: INLINE_PNG,
    caption: 'Oculta temporalmente',
    status: 'hidden' as const,
    createdAt: '2026-01-20T12:00:00.000Z',
    product: {
      id: MOCK_FAVORITE_PRODUCT.id,
      name: MOCK_FAVORITE_PRODUCT.name,
      slug: MOCK_FAVORITE_PRODUCT.slug,
      categorySlug: MOCK_CATEGORY.slug,
    },
  },
];

async function seedDevSession(page: Page) {
  await page.addInitScript(
    ({ key, token }) => {
      window.localStorage.setItem(key, token);
    },
    { key: DEV_TOKEN_KEY, token: MOCK_DEV_TOKEN },
  );
}

async function fulfillJson(route: Parameters<Parameters<Page['route']>[1]>[0], body: unknown, status = 200) {
  await route.fulfill({
    status,
    contentType: 'application/json',
    headers: CORS_HEADERS,
    body: JSON.stringify(body),
  });
}

async function mockAccountApi(page: Page, initialDisplayName = 'Lucía Cliente') {
  const state = {
    displayName: initialDisplayName,
    favoriteIds: [MOCK_FAVORITE_PRODUCT.id],
    patchCalls: [] as Array<{ displayName: string }>,
    deleteFavoriteCalls: [] as string[],
  };

  await page.route(`${API_ORIGIN}/**`, async (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    const url = new URL(request.url());

    if (url.pathname === '/me' && request.method() === 'GET') {
      await fulfillJson(route, {
        id: 'user-cliente-1',
        email: 'cliente@example.com',
        displayName: state.displayName,
        avatarUrl: null,
        role: 'customer',
      });
      return;
    }

    if (url.pathname === '/me' && request.method() === 'PATCH') {
      const body = request.postDataJSON() as { displayName: string };
      state.displayName = body.displayName;
      state.patchCalls.push(body);
      await fulfillJson(route, {
        id: 'user-cliente-1',
        email: 'cliente@example.com',
        displayName: state.displayName,
        avatarUrl: null,
        role: 'customer',
      });
      return;
    }

    if (url.pathname === '/me/favorites' && request.method() === 'GET') {
      const items = state.favoriteIds.includes(MOCK_FAVORITE_PRODUCT.id) ? [MOCK_FAVORITE_PRODUCT] : [];
      await fulfillJson(route, {
        productIds: [...state.favoriteIds],
        items,
      });
      return;
    }

    if (url.pathname.startsWith('/me/favorites/') && request.method() === 'DELETE') {
      const productId = url.pathname.replace('/me/favorites/', '');
      state.deleteFavoriteCalls.push(productId);
      state.favoriteIds = state.favoriteIds.filter((id) => id !== productId);
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    if (url.pathname === '/gallery/mine' && request.method() === 'GET') {
      await fulfillJson(route, MOCK_MY_GALLERY);
      return;
    }

    await fulfillJson(route, { message: `Unhandled mock: ${request.method()} ${url.pathname}` }, 404);
  });

  return state;
}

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
  await seedDevSession(page);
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
  await seedDevSession(page);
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
  await seedDevSession(page);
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
  await seedDevSession(page);
  await mockAccountApi(page);

  await page.goto('/mi-cuenta');
  const tabs = page.getByRole('tablist', { name: 'Secciones de mi cuenta' });
  await expect(tabs.getByRole('tab')).toHaveCount(3);
  for (const tab of await tabs.getByRole('tab').all()) await expect(tab).toBeInViewport({ ratio: 1 });
  expect(await tabs.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);

  assertNoErrors();
});
