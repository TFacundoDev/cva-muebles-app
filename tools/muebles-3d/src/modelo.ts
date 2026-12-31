import type { BufferGeometry } from 'three';

/** 3D coordinate or offset vector `[x, y, z]` in meters. */
export type Vec3 = [number, number, number];

/**
 * Material slot keys recognized by the glTF exporter.
 *
 * @remarks
 * `madera` is the only slot with multiple finish variants, exported via `KHR_materials_variants`.
 */
export type ClaveMaterial = 'madera' | 'interior' | 'terciado' | 'junta' | 'granito' | 'vidrio' | 'metal';

/** Finishes that belong to specific furniture pieces instead of the standard tone range. */
export type TonoPropio = 'pino';

/** Geometry mesh paired with the material slot key it uses. */
export interface Malla {
  geometria: BufferGeometry;
  material: ClaveMaterial;
}

/**
 * Independently movable or static furniture part whose origin is its pivot or translation anchor
 * (for example, the hinge edge on a door), with meshes expressed in part-local coordinates.
 */
export interface Pieza {
  nombre: string;
  /** Resting position in meters when the furniture is closed and assembled. */
  posicion: Vec3;
  /** Translation offset in meters applied during the `desarmar` animation clip. */
  desarme: Vec3;
  /** Opening rotation angle around the Y axis in radians (doors only). */
  apertura?: number;
  /** Hinge side whose edge aligns with the part origin (doors only). */
  bisagra?: 'izq' | 'der';
  /** Forward Z-axis slide distance in meters (drawers only). */
  recorrido?: number;
  mallas: Malla[];
}

/** Complete 3D furniture definition composed of named parts. */
export interface Mueble {
  nombre: string;
  /**
   * Real finish of the piece when it is not one of the standard tones. It becomes the default
   * material, which is the one the store shows, ahead of the standard variants.
   */
  tonoPropio?: TonoPropio;
  piezas: Pieza[];
}

/**
 * Creates an empty furniture part with the given name, disassembly offset, and resting position.
 *
 * @param nombre - Unique glTF node name for the part.
 * @param desarme - Offset vector applied in the `desarmar` clip.
 * @param posicion - Resting world position in meters.
 * @returns Newly initialized `Pieza`.
 */
export function crearPieza(nombre: string, desarme: Vec3 = [0, 0, 0], posicion: Vec3 = [0, 0, 0]): Pieza {
  return { nombre, posicion, desarme, mallas: [] };
}

/**
 * Appends one or more Three.js geometries under a material slot to a furniture part.
 *
 * @param pieza - Target furniture part.
 * @param material - Material slot key for the geometries.
 * @param geometrias - Geometries expressed in the part's local space.
 */
export function agregar(pieza: Pieza, material: ClaveMaterial, ...geometrias: BufferGeometry[]): void {
  for (const geometria of geometrias) pieza.mallas.push({ geometria, material });
}

/**
 * Translates all geometries of a part and compensates `pieza.posicion` so its world placement stays unchanged,
 * effectively moving its pivot origin (for example, to the opposite hinge edge).
 *
 * @param pieza - Target furniture part to adjust.
 * @param dx - Local X translation applied to meshes in meters.
 * @param dy - Local Y translation applied to meshes in meters.
 * @param dz - Local Z translation applied to meshes in meters.
 */
export function correrOrigen(pieza: Pieza, dx: number, dy = 0, dz = 0): void {
  for (const m of pieza.mallas) m.geometria.translate(dx, dy, dz);
  pieza.posicion = [pieza.posicion[0] - dx, pieza.posicion[1] - dy, pieza.posicion[2] - dz];
}
