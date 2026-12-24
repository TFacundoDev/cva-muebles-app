import { type Document, getBounds, type Node } from '@gltf-transform/core';
import { validateBytes } from 'gltf-validator';
import { armarDocumento, crearIO } from '../src/exportar.js';
import type { Mueble } from '../src/modelo.js';
import { type Catalogo, crearCatalogo } from '../src/piezas/materiales.js';

let catalogo: Promise<Catalogo> | undefined;

export interface MuebleArmado {
  mueble: Mueble;
  glb: Uint8Array;
  /** El documento releído del .glb, tal como lo vería cualquier visor. */
  doc: Document;
  informe: Awaited<ReturnType<typeof validateBytes>>;
}

/** Arma el mueble en memoria, lo escribe, lo vuelve a leer y lo pasa por el validador. */
export async function armar(crear: () => Mueble): Promise<MuebleArmado> {
  catalogo ??= crearCatalogo();
  const mueble = crear();
  const io = crearIO();
  const glb = await io.writeBinary(armarDocumento(mueble, await catalogo));
  const doc = await io.readBinary(glb);
  const informe = await validateBytes(glb, { maxIssues: 0 });
  return { mueble, glb, doc, informe };
}

export function caja(doc: Document) {
  const escena = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
  return getBounds(escena);
}

/** Caja de la malla de un nodo en sus propias coordenadas (sin su posición ni sus hijos). */
export function cajaLocal(nodo: Node) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const prim of nodo.getMesh()?.listPrimitives() ?? []) {
    const pos = prim.getAttribute('POSITION');
    if (!pos) continue;
    const a = pos.getMin([0, 0, 0]);
    const b = pos.getMax([0, 0, 0]);
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], a[i]);
      max[i] = Math.max(max[i], b[i]);
    }
  }
  return { min, max };
}
