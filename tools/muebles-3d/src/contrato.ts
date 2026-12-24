import type { Document } from '@gltf-transform/core';

/** Límites que cumple todo mueble para verse fluido y entrar en el AR de los celulares. */
export const LIMITES = {
  bytes: 2 * 1024 * 1024,
  triangulos: 50_000,
  materiales: 10,
  transparentes: 2,
  ladoTextura: 1024,
} as const;

/**
 * Scene Viewer (AR de Android) reproduce en bucle la primera animación del archivo:
 * por eso la primera es una quieta.
 */
export const CLIP_REPOSO = 'reposo';

/** Movimientos posibles, en el orden en que van en el archivo. Cada mueble trae solo los suyos. */
export const MOVIMIENTOS = ['puertas', 'cajon', 'desarmar'] as const;

export interface Medicion {
  triangulos: number;
  materiales: number;
  transparentes: number;
  ladoTexturaMax: number;
}

/** Cuenta lo que importa para los límites. Lo usan el armado y los tests. */
export function medir(doc: Document): Medicion {
  const root = doc.getRoot();
  let triangulos = 0;
  for (const mesh of root.listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const indices = prim.getIndices();
      triangulos += (indices ? indices.getCount() : (prim.getAttribute('POSITION')?.getCount() ?? 0)) / 3;
    }
  }
  const materiales = root.listMaterials();
  let ladoTexturaMax = 0;
  for (const t of root.listTextures()) {
    const [ancho, alto] = t.getSize() ?? [0, 0];
    ladoTexturaMax = Math.max(ladoTexturaMax, ancho, alto);
  }
  return {
    triangulos,
    materiales: materiales.length,
    transparentes: materiales.filter((m) => m.getAlphaMode() === 'BLEND').length,
    ladoTexturaMax,
  };
}
