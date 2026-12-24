import { expect, type Page, test } from '@playwright/test';
import type { ModelViewerElement } from '../src/types/model-viewer';

// Puertas y cajón que se abren sobre el modelo, con los .glb de e2e/fixtures.

// Sin placa de video el visor dibuja por software y tarda bastante.
// Van de a una: varias dibujando en paralelo se traban entre sí.
test.describe.configure({ mode: 'default' });
test.slow();

async function show3d(page: Page, slug: string) {
  await page.goto(`/muebles/mesas/${slug}`);
  await page.getByRole('button', { name: /Ver en 3D/ }).click();
  await page.waitForFunction(() => document.querySelector<ModelViewerElement>('model-viewer')?.loaded);
}

/** Punto de la pantalla donde cae el botón de una parte, corrido unos píxeles para tocar la pieza y no el botón. */
async function nextTo(page: Page, name: string) {
  const box = await page.getByRole('button', { name }).boundingBox();
  if (!box) throw new Error(`No se ve el botón ${name}`);
  return { x: box.x + box.width / 2 + 30, y: box.y + box.height / 2 };
}

/** Profundidad (z del glb) de lo que hay bajo un punto de la pantalla. */
function depthAt(page: Page, point: { x: number; y: number }) {
  return page.evaluate(
    ({ x, y }) =>
      document.querySelector<ModelViewerElement>('model-viewer')?.positionAndNormalFromPoint(x, y)?.position.z ?? null,
    point,
  );
}

test('el cajón se abre y se cierra tocándolo sobre el modelo', async ({ page }) => {
  await show3d(page, 'prueba-mueble');
  const open = page.getByRole('button', { name: 'Abrir cajón' });
  await expect(open).toHaveAttribute('data-open', 'false', { timeout: 30_000 });
  // La cámara se sigue acomodando un instante después de cargar.
  await page.waitForTimeout(1000);
  const point = await nextTo(page, 'Abrir cajón');
  const closed = await depthAt(page, point);
  expect(closed).not.toBeNull();

  await page.mouse.click(point.x, point.y);
  await expect(page.getByRole('button', { name: 'Cerrar cajón' })).toHaveAttribute('data-open', 'true');
  // El frente del cajón avanza 0,6 en el glb, achicado a la mitad por "normalizado".
  await expect.poll(async () => ((await depthAt(page, point)) ?? 0) - (closed ?? 0)).toBeGreaterThan(0.25);
  // Las puertas van por separado.
  await expect(page.getByRole('button', { name: 'Abrir puertas' })).toHaveAttribute('data-open', 'false');

  // Que el cierre arranque desde donde está la pieza lo cubre part-motion.spec.ts:
  // acá, con el render por software de la CI, muestrear cuadros sería inestable.
  await page.mouse.click(point.x, point.y);
  await expect(open).toHaveAttribute('data-open', 'false');
  await expect.poll(async () => Math.abs(((await depthAt(page, point)) ?? 0) - (closed ?? 0))).toBeLessThan(0.01);
});

test('con teclado y movimiento reducido las puertas saltan al final', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show3d(page, 'prueba-mueble');
  await page.getByRole('button', { name: 'Abrir puertas' }).press('Enter');
  const close = page.getByRole('button', { name: 'Cerrar puertas' });
  await expect(close).toHaveAttribute('data-open', 'true');
  await close.press('Enter');
  await expect(page.getByRole('button', { name: 'Abrir puertas' })).toHaveAttribute('data-open', 'false');
});

test('arrastrar para girar no abre nada', async ({ page }) => {
  await show3d(page, 'prueba-mueble');
  await page.waitForTimeout(1000);
  const point = await nextTo(page, 'Abrir cajón');
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.move(point.x + 80, point.y, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator('model-viewer button[data-open="true"]')).toHaveCount(0);
});

test('un modelo sin movimientos no muestra botones', async ({ page }) => {
  const file = page.waitForResponse((response) => response.url().endsWith('sin-movimiento.glb'));
  await show3d(page, 'prueba-sin-movimiento');
  await file;
  await page.waitForTimeout(500);
  await expect(page.locator('model-viewer button[slot^="hotspot"]')).toHaveCount(0);
});
