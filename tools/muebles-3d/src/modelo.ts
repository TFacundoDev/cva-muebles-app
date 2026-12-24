import type { BufferGeometry } from 'three';

export type Vec3 = [number, number, number];

/**
 * Materiales que entiende el exportador. `madera` es el único con tonos: se exporta
 * una vez por tono y se elige con KHR_materials_variants.
 */
export type ClaveMaterial = 'madera' | 'interior' | 'granito' | 'vidrio' | 'metal';

export interface Malla {
  geometria: BufferGeometry;
  material: ClaveMaterial;
}

/**
 * Una parte del mueble que se mueve sola. Su origen es el punto sobre el que gira o se
 * desplaza: en una puerta, la bisagra. Las geometrías ya están en coordenadas de la pieza.
 */
export interface Pieza {
  nombre: string;
  /** Posición con el mueble cerrado y armado, en metros. */
  posicion: Vec3;
  /** Cuánto se corre en el clip `desarmar`. */
  desarme: Vec3;
  /** Ángulo de apertura sobre el eje Y, en radianes. Solo las puertas. */
  apertura?: number;
  /** De qué canto cuelga la puerta: el origen de la pieza cae sobre ese canto. Solo las puertas. */
  bisagra?: 'izq' | 'der';
  /** Cuánto sale hacia el frente (eje Z), en metros. Solo los cajones. */
  recorrido?: number;
  mallas: Malla[];
}

export interface Mueble {
  nombre: string;
  piezas: Pieza[];
}

export function crearPieza(nombre: string, desarme: Vec3 = [0, 0, 0], posicion: Vec3 = [0, 0, 0]): Pieza {
  return { nombre, posicion, desarme, mallas: [] };
}

export function agregar(pieza: Pieza, material: ClaveMaterial, ...geometrias: BufferGeometry[]): void {
  for (const geometria of geometrias) pieza.mallas.push({ geometria, material });
}

/** Corre todas las geometrías de la pieza, por ejemplo para mover el origen a la otra bisagra. */
export function correrOrigen(pieza: Pieza, dx: number, dy = 0, dz = 0): void {
  for (const m of pieza.mallas) m.geometria.translate(dx, dy, dz);
  pieza.posicion = [pieza.posicion[0] - dx, pieza.posicion[1] - dy, pieza.posicion[2] - dz];
}
