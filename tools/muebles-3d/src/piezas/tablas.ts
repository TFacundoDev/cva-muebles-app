import {
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  ExtrudeGeometry,
  LatheGeometry,
  Shape,
  Vector2,
} from 'three';
import { hash } from './texturas.js';

/** Wood grain orientation: `'v'` for vertical, `'h'` for horizontal. */
export type Veta = 'v' | 'h';

/** Metros de madera que entran en una repetición de la textura. */
const ESCALA_VETA = 2.2;

/** 2D board outline expressed as a Three.js `Shape` or an array of `[x, y]` vertices. */
export type Contorno = Shape | [number, number][];

/** Desfase de la veta derivado de las medidas: tablas distintas no muestran la misma veta. */
function desfase(...valores: number[]): number {
  const a = Math.round(valores.reduce((s, v, i) => s + v * (i + 1) * 997, 0) * 1000);
  return hash(a, valores.length) * 7;
}

/**
 * Projects world-scale wood grain UV coordinates onto each face according to its normal,
 * keeping grain scale consistent across faces and edges of the same board.
 *
 * @param geo - Input geometry to assign grain UVs to.
 * @param dir - Wood grain direction (`'v'` or `'h'`).
 * @param semilla - Deterministic UV offset seed to vary grain between boards.
 * @returns Non-indexed geometry with computed `uv` attributes.
 */
export function proyectarVeta(geo: BufferGeometry, dir: Veta, semilla: number): BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const ax = Math.abs(n.getX(i));
    const ay = Math.abs(n.getY(i));
    const az = Math.abs(n.getZ(i));
    let a: number;
    let b: number;
    if (az >= ax && az >= ay) {
      a = x;
      b = y;
    } else if (ax >= ay) {
      a = z;
      b = y;
    } else {
      a = dir === 'h' ? x : z;
      b = dir === 'h' ? z : x;
    }
    if (dir === 'h') [a, b] = [b, a];
    uv[i * 2] = a * ESCALA_VETA + semilla;
    uv[i * 2 + 1] = b * ESCALA_VETA * 0.6 + semilla * 0.7;
  }
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  return g;
}

/**
 * Creates a wood-grain-mapped axis-aligned box defined by two opposite corners.
 *
 * @param x0 - Minimum X coordinate in meters.
 * @param y0 - Minimum Y coordinate in meters.
 * @param z0 - Minimum Z coordinate in meters.
 * @param x1 - Maximum X coordinate in meters.
 * @param y1 - Maximum Y coordinate in meters.
 * @param z1 - Maximum Z coordinate in meters.
 * @param dir - Wood grain direction (`'v'` by default).
 * @returns Positioned `BufferGeometry` with projected grain UVs.
 */
export function caja(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, dir: Veta = 'v') {
  const g = proyectarVeta(new BoxGeometry(x1 - x0, y1 - y0, z1 - z0), dir, desfase(x0, y0, z0, x1, y1, z1));
  return g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}

/**
 * Returns the four corner points of an axis-aligned 2D rectangle.
 *
 * @param x0 - Minimum X coordinate.
 * @param y0 - Minimum Y coordinate.
 * @param x1 - Maximum X coordinate.
 * @param y1 - Maximum Y coordinate.
 * @returns Counter-clockwise corner pairs `[x, y]`.
 */
export const rect = (x0: number, y0: number, x1: number, y1: number): [number, number][] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

/** Bevel and grain-seed options for {@link tabla}. */
export interface OpcionesTabla {
  /** Bevel width inset along the board edge in meters. */
  bisel?: number;
  /** Bevel depth in meters; defaults to `bisel`. */
  biselEspesor?: number;
  /** Extra seed used to vary wood grain between identically shaped boards. */
  semilla?: number;
}

/**
 * Extrudes a 2D XY outline toward `+Z` with an inset bevel and wood-grain UVs.
 *
 * @remarks
 * The front face sits at `z + espesor` (where handles attach) and the rear bevel
 * extends back to `z - biselEspesor`. Because the bevel is inset, the outer silhouette
 * preserves exact front dimensions.
 *
 * @param contorno - 2D profile as a `Shape` or array of `[x, y]` points.
 * @param z - Base Z position in meters.
 * @param espesor - Board thickness in meters.
 * @param dir - Wood grain direction.
 * @param opciones - Optional bevel and grain-seed configuration.
 * @returns Extruded board geometry with projected grain UVs.
 */
export function tabla(contorno: Contorno, z: number, espesor: number, dir: Veta, opciones: OpcionesTabla = {}) {
  const bisel = opciones.bisel ?? 0.003;
  const biselEspesor = opciones.biselEspesor ?? bisel;
  const forma = contorno instanceof Shape ? contorno : new Shape(contorno.map(([x, y]) => new Vector2(x, y)));
  const geo = new ExtrudeGeometry(forma, {
    depth: espesor - biselEspesor,
    bevelEnabled: true,
    bevelSize: bisel,
    bevelOffset: -bisel,
    bevelThickness: biselEspesor,
    bevelSegments: 2,
    curveSegments: 24,
  });
  const inicio = forma.getPoints()[0];
  const semilla = desfase(inicio.x, inicio.y, z, espesor, opciones.semilla ?? 0);
  return proyectarVeta(geo, dir, semilla).translate(0, 0, z);
}

/**
 * Creates a lathe geometry revolved around the Y axis from `[radius, height]` profile points.
 *
 * @param perfil - Sequence of `[radius, height]` profile coordinates in meters.
 * @param segmentos - Radial segment count around the circumference.
 * @returns Revolved `LatheGeometry`.
 */
export function torneado(perfil: [number, number][], segmentos: number) {
  return new LatheGeometry(
    perfil.map(([r, y]) => new Vector2(r, y)),
    segmentos,
  );
}
