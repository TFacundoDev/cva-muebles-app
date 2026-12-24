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

/** Hacia dónde corre la veta: `v` vertical, `h` horizontal. */
export type Veta = 'v' | 'h';

/** Metros de madera que entran en una repetición de la textura. */
const ESCALA_VETA = 2.2;

export type Contorno = Shape | [number, number][];

/** Desfase de la veta derivado de las medidas: tablas distintas no muestran la misma veta. */
function desfase(...valores: number[]): number {
  const a = Math.round(valores.reduce((s, v, i) => s + v * (i + 1) * 997, 0) * 1000);
  return hash(a, valores.length) * 7;
}

/**
 * Proyecta la veta en metros reales según hacia dónde mira cada cara. Así un canto y
 * una cara de la misma tabla tienen la veta a la misma escala.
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

/** Caja dada por dos esquinas opuestas. */
export function caja(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, dir: Veta = 'v') {
  const g = proyectarVeta(new BoxGeometry(x1 - x0, y1 - y0, z1 - z0), dir, desfase(x0, y0, z0, x1, y1, z1));
  return g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}

export const rect = (x0: number, y0: number, x1: number, y1: number): [number, number][] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

export interface OpcionesTabla {
  /** Ancho del canto suavizado. */
  bisel?: number;
  /** Profundidad del canto suavizado; por defecto igual al ancho. */
  biselEspesor?: number;
  /** Para variar la veta entre tablas de igual forma. */
  semilla?: number;
}

/**
 * Contorno plano (en XY) con espesor hacia +Z y el canto suavizado. La cara de adelante
 * queda en z + espesor (ahí se apoyan los tiradores) y el bisel de atrás asoma hasta
 * z - biselEspesor. El bisel queda adentro del contorno: de frente mide lo que dice.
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

/** Pieza torneada alrededor del eje Y, desde un perfil [radio, altura]. */
export function torneado(perfil: [number, number][], segmentos: number) {
  return new LatheGeometry(
    perfil.map(([r, y]) => new Vector2(r, y)),
    segmentos,
  );
}
