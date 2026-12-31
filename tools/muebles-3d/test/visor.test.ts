import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearVisor, type Visor } from '../src/visor/servidor.js';

describe('visor local', () => {
  let carpeta: string;
  let visor: Visor;
  let url: string;
  beforeAll(async () => {
    carpeta = await mkdtemp(join(tmpdir(), 'visor-'));
    await writeFile(join(carpeta, 'mesa.glb'), 'glTF');
    await writeFile(join(carpeta, 'notas.txt'), 'privado');
    visor = crearVisor(carpeta);
    await new Promise<void>((listo) => visor.servidor.listen(0, '127.0.0.1', listo));
    url = `http://127.0.0.1:${(visor.servidor.address() as AddressInfo).port}`;
  });
  afterAll(async () => {
    visor.servidor.closeAllConnections();
    await new Promise((listo) => visor.servidor.close(listo));
    await rm(carpeta, { recursive: true });
  });

  it('sirve la página y el mismo model-viewer que la tienda', async () => {
    expect(await (await fetch(url)).text()).toContain('<model-viewer');
    expect((await fetch(`${url}/model-viewer.js`)).headers.get('content-type')).toContain('javascript');
  });

  it('lista solo los .glb y los entrega', async () => {
    expect(await (await fetch(`${url}/modelos`)).json()).toMatchObject([{ nombre: 'mesa', bytes: 4 }]);
    const glb = await fetch(`${url}/modelos/mesa.glb?v=1`);
    expect(glb.headers.get('content-type')).toBe('model/gltf-binary');
    expect(await glb.text()).toBe('glTF');
  });

  it('no entrega nada más de la carpeta ni de afuera', async () => {
    for (const ruta of ['/modelos/notas.txt', '/modelos/..%2Fpackage.glb', '/package.json'])
      expect((await fetch(url + ruta)).status).toBe(404);
  });

  it('le cuenta el último estado a la página que se conecta después', async () => {
    visor.avisar({ tipo: 'error', detalle: 'falta una pieza' });
    const lector = (await fetch(`${url}/avisos`)).body?.getReader();
    const { value } = (await lector?.read()) ?? {};
    await lector?.cancel();
    expect(new TextDecoder().decode(value)).toContain('falta una pieza');
  });
});
