import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { expect, it } from 'vitest';
import { ponerAlLado } from '../src/capturas/montaje.js';

const lisa = (width: number, height: number, background: string) =>
  sharp({ create: { width, height, channels: 3, background } });

it('pone la foto real a la izquierda y el modelo a la derecha, a la misma altura', async () => {
  const carpeta = await mkdtemp(join(tmpdir(), 'capturas-'));
  try {
    const [foto, montaje] = [join(carpeta, 'foto.jpg'), join(carpeta, 'montaje.png')];
    // Acostada y con la marca de giro que guardan los celulares: derecha mide 100 × 200
    await lisa(200, 100, '#f00').withMetadata({ orientation: 6 }).jpeg().toFile(foto);
    await ponerAlLado(foto, await lisa(900, 400, '#00f').png().toBuffer(), montaje);

    const { data, info } = await sharp(montaje).raw().toBuffer({ resolveWithObject: true });
    expect([info.width, info.height]).toEqual([400 + 8 + 1800, 800]);
    const color = (x: number) => [...data.subarray(x * info.channels, x * info.channels + 3)];
    expect(color(200)[0]).toBeGreaterThan(200);
    expect(color(404)).toEqual([255, 255, 255]);
    expect(color(1300)).toEqual([0, 0, 255]);
  } finally {
    await rm(carpeta, { recursive: true });
  }
});
