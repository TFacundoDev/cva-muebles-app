import { CACHE_TAGS } from '@cva/shared';
import { expect, type Page, test } from '@playwright/test';
import { REVALIDATE_SECRET } from '../e2e/env';
import { solidPng } from './png';

// Each step builds on what the previous one saved in the database.
test.describe.configure({ mode: 'serial' });

// Unique per run: a retry finds the database as it was left, and the web cache may remember earlier runs.
const RUN = Date.now().toString(36);
const OWNER = { email: 'dueno@cva.test', name: 'Dueño de prueba' };
const CUSTOMER = { email: `clienta-${RUN}@cva.test`, name: 'Clara Prueba' };
const CATEGORY = `Escritorios ${RUN}`;
const PRODUCT = `Escritorio Lapacho ${RUN}`;
const CAPTION = `El escritorio en mi estudio ${RUN}`;

let productPath = '';

// The web keeps its data cache on disk, and the database starts empty: mark what earlier runs saw as stale.
test.beforeAll(async ({ playwright }, testInfo) => {
  const request = await playwright.request.newContext({ baseURL: testInfo.project.use.baseURL });
  const response = await request.post('/api/revalidate', {
    headers: { 'x-revalidate-secret': REVALIDATE_SECRET },
    data: { tags: Object.values(CACHE_TAGS) },
  });
  expect(response.ok()).toBe(true);
  await request.dispose();
});

async function signIn(page: Page, path: string, person: { email: string; name: string }) {
  await page.goto(path);
  await page.getByLabel('Email').fill(person.email);
  await page.getByLabel('Nombre', { exact: true }).fill(person.name);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

async function signInOwner(page: Page) {
  await signIn(page, '/admin/login', OWNER);
  await expect(page.getByRole('heading', { level: 1, name: 'Resumen' })).toBeVisible();
}

async function signInCustomer(page: Page) {
  await signIn(page, '/ingresar', CUSTOMER);
  await expect(page).not.toHaveURL(/\/ingresar/);
}

/** Cached pages serve the old copy once more after a change, so reload until the new one shows. */
async function reloadUntil(page: Page, path: string, check: () => Promise<void>) {
  await expect(async () => {
    await page.goto(path);
    await check();
  }).toPass({ timeout: 30_000 });
}

const answered = (page: Page, method: string, path: RegExp) =>
  page.waitForResponse(
    (response) => response.request().method() === method && path.test(new URL(response.url()).pathname),
  );

const productLink = (page: Page) => page.getByRole('main').getByRole('link', { name: PRODUCT });

test('el dueño carga y publica un mueble, y un visitante lo ve', async ({ page, browser }) => {
  const visitorContext = await browser.newContext();
  const visitor = await visitorContext.newPage();
  // Visited before publishing, so the empty catalog is what the web has cached.
  await visitor.goto('/muebles');
  await expect(visitor.getByRole('heading', { level: 1, name: 'Catálogo' })).toBeVisible();
  await expect(productLink(visitor)).toHaveCount(0);

  await signInOwner(page);
  await page.goto('/admin/categorias');
  const categoryName = page.getByLabel('Nombre de la categoría nueva');
  await categoryName.fill(CATEGORY);
  await page.getByRole('button', { name: 'Agregar' }).click();
  await expect(categoryName).toHaveValue('');

  await page.goto('/admin/productos/nuevo');
  await page.getByLabel('Nombre', { exact: true }).fill(PRODUCT);
  await page.getByLabel('Categoría').selectOption({ label: CATEGORY });
  await page.getByLabel('Elegir fotos').setInputFiles(solidPng('frente.png', [138, 90, 51]));
  await page.getByRole('button', { name: 'Guardar y seguir' }).click();
  await expect(page).toHaveURL(/\/admin\/productos\/(?!nuevo)[^/#]+#modelo$/);

  await page.getByRole('tab', { name: /Publicar/ }).click();
  await page.getByRole('button', { name: 'Publicar en la tienda' }).click();
  await expect(page.getByText('Se ve en la tienda.')).toBeVisible();

  await reloadUntil(visitor, '/muebles', () => expect(productLink(visitor)).toBeVisible({ timeout: 2000 }));
  productPath = (await productLink(visitor).getAttribute('href')) ?? '';
  // Must open on the first try: the owner preview must not leave the draft's 404 in the cache.
  await visitor.goto(productPath);
  await expect(visitor.getByRole('heading', { level: 1, name: PRODUCT })).toBeVisible();
  const photo = visitor.getByRole('img', { name: PRODUCT }).first();
  await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await visitorContext.close();
});

test('una clienta guarda el mueble y lo sigue viendo en su cuenta', async ({ page }) => {
  await signInCustomer(page);
  await page.goto(productPath);

  const saved = answered(page, 'PUT', /^\/me\/favorites\//);
  await page.getByRole('button', { name: `Guardar ${PRODUCT} en favoritos` }).click();
  expect((await saved).ok()).toBe(true);

  await page.goto('/mi-cuenta');
  await page.reload();
  await expect(page.getByRole('tab', { name: 'Mis favoritos (1)' })).toBeVisible();
  await expect(productLink(page)).toBeVisible();
});

test('la foto de una clienta se publica recién cuando el dueño la aprueba', async ({ page, browser }) => {
  await signInCustomer(page);
  await page.goto('/galeria/subir');
  await page.getByLabel('¿Qué mueble es?').selectOption({ label: PRODUCT });
  await page.getByLabel('Elegir foto').setInputFiles(solidPng('estudio.png', [95, 122, 90]));
  await page.getByLabel(/^Comentario/).fill(CAPTION);
  await page.getByRole('checkbox', { name: /Acepto que se publique/ }).check();
  await page.getByRole('button', { name: 'Enviar para aprobación' }).click();
  await expect(page.getByText('Recibimos tu foto')).toBeVisible();

  const visitorContext = await browser.newContext();
  const visitor = await visitorContext.newPage();
  await visitor.goto('/galeria');
  await expect(visitor.getByRole('heading', { level: 1, name: 'Galería de clientes' })).toBeVisible();
  await expect(visitor.getByRole('img', { name: CAPTION })).toHaveCount(0);

  const ownerContext = await browser.newContext();
  const owner = await ownerContext.newPage();
  await signInOwner(owner);
  await owner.goto('/admin/galeria');
  const card = owner.getByRole('listitem').filter({ hasText: CAPTION });
  const approve = card.getByRole('button', { name: 'Aprobar' });
  await approve.click();
  await expect(approve).toHaveCount(0);

  await reloadUntil(visitor, '/galeria', () =>
    expect(visitor.getByRole('img', { name: CAPTION })).toBeVisible({ timeout: 2000 }),
  );
  await ownerContext.close();
  await visitorContext.close();
});

test('una clienta no puede usar el panel', async ({ page }) => {
  await signInCustomer(page);

  for (const path of ['/admin', '/admin/productos']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: 'Tu cuenta no tiene acceso al panel' })).toBeVisible();
    await expect(page.getByRole('link', { name: PRODUCT })).toHaveCount(0);
  }
});

test('el dueño oculta el mueble y desaparece de la tienda', async ({ page, browser }) => {
  const visitorContext = await browser.newContext();
  const visitor = await visitorContext.newPage();
  await visitor.goto(productPath);
  await expect(visitor.getByRole('heading', { level: 1, name: PRODUCT })).toBeVisible();

  await signInOwner(page);
  await page.goto('/admin/productos');
  const row = page.getByRole('row', { name: new RegExp(PRODUCT) });
  await row.getByRole('button', { name: 'Ocultar' }).click();
  await expect(row.getByRole('button', { name: 'Publicar' })).toBeVisible();

  await reloadUntil(visitor, '/muebles', async () => {
    await expect(visitor.getByRole('heading', { level: 1, name: 'Catálogo' })).toBeVisible({ timeout: 2000 });
    await expect(productLink(visitor)).toHaveCount(0, { timeout: 2000 });
  });
  await reloadUntil(visitor, productPath, () =>
    expect(visitor.getByRole('heading', { level: 1, name: 'No encontramos esa página' })).toBeVisible({
      timeout: 2000,
    }),
  );
  await visitorContext.close();
});
