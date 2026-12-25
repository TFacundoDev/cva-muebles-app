import type { Document } from '@gltf-transform/core';

/** Resource limits enforced on every furniture `.glb` to keep mobile AR smooth. */
export const LIMITES = {
  bytes: 2 * 1024 * 1024,
  triangulos: 50_000,
  materiales: 10,
  transparentes: 2,
  ladoTextura: 1024,
} as const;

/**
 * Name of the static idle animation clip placed first in each `.glb`.
 *
 * @remarks
 * Android Scene Viewer automatically loops the first animation clip in a file,
 * so keeping an idle clip first prevents doors and drawers from animating on load.
 */
export const CLIP_REPOSO = 'reposo';

/** Supported interactive animation clip names in canonical glTF export order. */
export const MOVIMIENTOS = ['puertas', 'cajon', 'desarmar'] as const;

/** Measured geometry, material, and texture metrics for a glTF document. */
export interface Medicion {
  triangulos: number;
  materiales: number;
  transparentes: number;
  ladoTexturaMax: number;
}

/**
 * Measures triangle count, material count, transparent materials, and maximum texture dimension.
 *
 * @param doc - glTF-Transform document to inspect.
 * @returns Aggregated complexity metrics checked against {@link LIMITES}.
 */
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
