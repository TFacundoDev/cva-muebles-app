import { expect, type Page, test } from '@playwright/test';
import { trackRuntimeErrors } from './helpers';

const API_ORIGIN = 'http://localhost:3001';
const DEV_TOKEN_KEY = 'cva.dev.token';
const MOCK_DEV_TOKEN = 'dev.eyJlbWFpbCI6ImV2YUBleGFtcGxlLmNvbSIsIm5hbWUiOiJFdmEifQ';

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
};

const MOCK_CATEGORY = {
  id: 'cat-mesas',
  name: 'Mesas',
  slug: 'mesas',
  sortOrder: 1,
};

const MOCK_PRODUCT_SUMMARY = {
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

const MOCK_ADMIN_PRODUCT_SUMMARY = {
  ...MOCK_PRODUCT_SUMMARY,
  modelStatus: 'ready' as const,
  updatedAt: '2026-01-15T12:00:00.000Z',
};

const MOCK_GALLERY_COUNTS = {
  pending: 2,
  approved: 5,
  rejected: 1,
};

const MOCK_SETTINGS = {
  whatsappNumber: '5491112345678',
  whatsappMessage: 'Hola, quiero consultar por un mueble',
  address: 'Av. Siempreviva 742',
  hours: 'Lun a Vie 9 a 18',
  mapsUrl: '',
  instagramUrl: '',
};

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

test('Filtro 3D en catálogo (/muebles?con3d=1) actualiza URL sin errores', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);

  await page.goto('/muebles');
  const filters = page.getByRole('complementary', { name: 'Filtros' });
  await expect(filters).toBeVisible();

  await filters.getByRole('link', { name: 'Solo con modelo 3D' }).click();

  await expect(page).toHaveURL(/\/muebles\?con3d=1$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Catálogo' })).toBeVisible();

  assertNoErrors();
});

test('Subida de galería (/galeria/subir) muestra login sin sesión y formulario con sesión mockeada', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);

  await page.goto('/galeria/subir');
  await expect(page.getByRole('heading', { level: 1, name: 'Subí tu foto' })).toBeVisible();
  await expect(page.getByText(/Para subir una foto necesitás entrar con tu cuenta/i)).toBeVisible();
  await expect(page.getByRole('button', { name: /Continuar con Google|Entrar/i }).first()).toBeVisible();

  await seedDevSession(page);
  await page.route(`${API_ORIGIN}/**`, async (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    const url = new URL(request.url());
    if (url.pathname === '/me') {
      await fulfillJson(route, {
        id: 'user-cliente-1',
        email: 'cliente@example.com',
        displayName: 'Lucía Cliente',
        role: 'customer',
      });
      return;
    }

    if (url.pathname === '/products' && url.searchParams.get('pageSize') === '60') {
      await fulfillJson(route, {
        items: [MOCK_PRODUCT_SUMMARY],
        total: 1,
        page: 1,
        pageSize: 60,
      });
      return;
    }

    if (url.pathname === '/gallery/mine') {
      await fulfillJson(route, []);
      return;
    }

    if (url.pathname === '/me/favorites') {
      await fulfillJson(route, { productIds: [], items: [] });
      return;
    }

    await fulfillJson(route, { message: `Unhandled mock: ${request.method()} ${url.pathname}` }, 404);
  });

  await page.goto('/galeria/subir');
  await expect(page.getByRole('heading', { level: 1, name: 'Subí tu foto' })).toBeVisible();
  await expect(page.getByText('Entraste como Lucía Cliente.')).toBeVisible();

  const productSelect = page.locator('#foto-mueble');
  await expect(productSelect).toBeVisible();
  await expect(productSelect.getByRole('option', { name: MOCK_PRODUCT_SUMMARY.name })).toBeAttached();
  await expect(page.getByRole('button', { name: 'Enviar para aprobación' })).toBeVisible();

  assertNoErrors();
});

test('Panel Admin (/admin) con sesión de dueño mockeada y ConfirmDialog accesible', async ({ page }) => {
  const assertNoErrors = trackRuntimeErrors(page);
  let deleteCalls = 0;

  await seedDevSession(page);
  await page.route(`${API_ORIGIN}/**`, async (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    const url = new URL(request.url());
    if (request.method() === 'DELETE') {
      deleteCalls += 1;
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    if (url.pathname === '/me') {
      await fulfillJson(route, {
        id: 'user-owner-1',
        email: 'dueno@example.com',
        displayName: 'Carlos Dueño',
        role: 'owner',
      });
      return;
    }

    if (url.pathname === '/admin/products') {
      await fulfillJson(route, {
        items: [MOCK_ADMIN_PRODUCT_SUMMARY],
        total: 1,
        page: 1,
        pageSize: 100,
      });
      return;
    }

    if (url.pathname === '/admin/gallery/counts') {
      await fulfillJson(route, MOCK_GALLERY_COUNTS);
      return;
    }

    if (url.pathname === '/admin/gallery') {
      await fulfillJson(route, { items: [], total: 0, page: 1, pageSize: 60 });
      return;
    }

    if (url.pathname === '/categories') {
      await fulfillJson(route, [MOCK_CATEGORY]);
      return;
    }

    if (url.pathname === '/settings/public') {
      await fulfillJson(route, MOCK_SETTINGS);
      return;
    }

    await fulfillJson(route, { message: `Unhandled mock: ${request.method()} ${url.pathname}` }, 404);
  });

  await page.goto('/admin');
  await expect(page.getByRole('heading', { level: 1, name: 'Resumen' })).toBeVisible();
  await expect(page.getByRole('main').getByText('Fotos por revisar')).toBeVisible();

  await page.getByRole('navigation', { name: 'Secciones del panel' }).getByRole('link', { name: 'Productos' }).click();
  await expect(page).toHaveURL(/\/admin\/productos$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Productos' })).toBeVisible();
  await expect(page.getByRole('link', { name: MOCK_ADMIN_PRODUCT_SUMMARY.name })).toBeVisible();

  const productRow = page.locator('tbody tr', { hasText: MOCK_ADMIN_PRODUCT_SUMMARY.name });
  await productRow.getByRole('button', { name: 'Borrar' }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute('aria-modal', 'true');
  await expect(dialog).toContainText(MOCK_ADMIN_PRODUCT_SUMMARY.name);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(deleteCalls).toBe(0);

  assertNoErrors();
});
