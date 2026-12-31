import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { mockAccountApi } from './account-mocks';
import { mockAdminApi } from './admin-mocks';
import { CUSTOMER_TOKEN, seedDevSession } from './mock-api';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

/** Existing violations, by path: only these rules are skipped, and only on that page. */
const KNOWN_ISSUES: Record<string, string[]> = {
  // Inline FavoriteButton shows "Guardar en favoritos" but is named "Guardar <product> en favoritos" (WCAG 2.5.3).
  '/muebles/mesas/mesa-roble-macizo': ['label-content-name-mismatch'],
  // Same button, on the product page with a 3D model.
  '/muebles/mesas/prueba-mueble': ['label-content-name-mismatch'],
};

// Entrance animations would be scanned half way, with wrong contrast.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

async function animationsFinished(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            // Endless ones, like a spinner, never finish.
            .filter((item) => item.playState === 'running' && item.effect?.getTiming().iterations !== Infinity).length,
      ),
    )
    .toBe(0);
}

async function expectNoViolations(page: Page, path: string) {
  await animationsFinished(page);
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_TAGS)
    .disableRules(KNOWN_ISSUES[path] ?? [])
    .analyze();
  const report = violations.map(
    ({ id, help, nodes }) => `${id}: ${help}\n  ${nodes.map((node) => node.target.join(' ')).join('\n  ')}`,
  );
  expect(report, report.join('\n')).toEqual([]);
}

const heading = (page: Page, name?: string) => page.getByRole('heading', { level: 1, name });

const PUBLIC_PAGES: Array<[path: string, ready: (page: Page) => ReturnType<typeof heading>]> = [
  ['/', (page) => heading(page)],
  ['/muebles', (page) => heading(page, 'Catálogo')],
  ['/muebles/mesas/mesa-roble-macizo', (page) => heading(page, 'Mesa Roble Macizo')],
  ['/muebles/mesas/prueba-mueble', (page) => page.getByRole('button', { name: /Ver en 3D/ })],
  ['/galeria', (page) => heading(page, 'Galería de clientes')],
  ['/contacto', (page) => heading(page, 'Visitá el taller o escribinos')],
  ['/ingresar', (page) => page.getByRole('button', { name: 'Entrar' })],
  ['/privacidad', (page) => heading(page)],
];

for (const [path, ready] of PUBLIC_PAGES) {
  test(`${path} no tiene violaciones de accesibilidad`, async ({ page }) => {
    await page.goto(path);
    await expect(ready(page)).toBeVisible();
    await expectNoViolations(page, path);
  });
}

test('/mi-cuenta con sesión no tiene violaciones de accesibilidad', async ({ page }) => {
  await seedDevSession(page, CUSTOMER_TOKEN);
  await mockAccountApi(page);

  await page.goto('/mi-cuenta');
  await expect(heading(page, 'Lucía Cliente')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Mesa Roble Macizo' })).toBeVisible();

  await expectNoViolations(page, '/mi-cuenta');
});

const ADMIN_PAGES: Array<[path: string, title: string, loaded: string]> = [
  ['/admin', 'Resumen', 'Fotos por revisar'],
  ['/admin/productos', 'Productos', 'Mesa Roble Macizo'],
];

for (const [path, title, loaded] of ADMIN_PAGES) {
  test(`${path} con sesión de dueño no tiene violaciones de accesibilidad`, async ({ page }) => {
    const api = await mockAdminApi(page);

    await page.goto(path);
    await expect(heading(page, title)).toBeVisible();
    await expect(page.getByRole('main').getByText(loaded).filter({ visible: true }).first()).toBeVisible();

    await expectNoViolations(page, path);
    api.verify();
  });
}
