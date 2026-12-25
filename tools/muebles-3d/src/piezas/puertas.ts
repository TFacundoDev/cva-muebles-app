import { Shape } from 'three';
import { rect, tabla, torneado } from './tablas.js';

/**
 * Builds a four-piece door frame (two stiles, bottom rail, and custom-shaped top rail)
 * anchored at the bottom-left corner (left-hand hinge origin).
 *
 * @param ancho - Total door width in meters.
 * @param alto - Total door height in meters.
 * @param montante - Stile width in meters.
 * @param travesano - Bottom rail height in meters.
 * @param superior - 2D `Shape` defining the top rail profile.
 * @param espesor - Frame thickness in meters.
 * @returns Array of extruded board geometries making up the door frame.
 */
export function bastidor(
  ancho: number,
  alto: number,
  montante: number,
  travesano: number,
  superior: Shape,
  espesor: number,
) {
  return [
    tabla(rect(0, 0, montante, alto), 0, espesor, 'v', { bisel: 0.004 }),
    tabla(rect(ancho - montante, 0, ancho, alto), 0, espesor, 'v', { bisel: 0.004 }),
    tabla(rect(montante, 0, ancho - montante, travesano), 0, espesor - 0.002, 'h'),
    tabla(superior, 0, espesor - 0.002, 'h'),
  ];
}

/**
 * Appends a segmental arch curve between `a` and `b` peaking at `c` onto a 2D `Shape`.
 *
 * @param s - Target Three.js `Shape` path to extend.
 * @param a - Left X coordinate of the arch span in meters.
 * @param b - Right X coordinate of the arch span in meters.
 * @param c - Center X coordinate of the arch crown in meters.
 * @param y - Base Y coordinate of the arch springline in meters.
 * @param subida - Arch rise height above `y` in meters.
 */
export function arco(s: Shape, a: number, b: number, c: number, y: number, subida: number): void {
  s.lineTo(a + 0.03, y);
  s.bezierCurveTo(a + 0.07, y + subida * 0.9, c - 0.05, y + subida, c, y + subida);
  s.bezierCurveTo(c + 0.05, y + subida, b - 0.07, y + subida * 0.9, b - 0.03, y);
}

/**
 * Builds an arched top rail `Shape` with the solid wood above and the arch cutout below.
 *
 * @param ancho - Total door width in meters.
 * @param alto - Total door height in meters.
 * @param montante - Stile width in meters.
 * @param yArco - Base Y coordinate of the arch springline in meters.
 * @param subida - Arch rise height in meters.
 * @returns Closed `Shape` for the arched top rail.
 */
export function travesanoArco(ancho: number, alto: number, montante: number, yArco: number, subida: number) {
  const x0 = montante;
  const x1 = ancho - montante;
  const s = new Shape();
  s.moveTo(x0, alto);
  s.lineTo(x0, yArco);
  arco(s, x0, x1, ancho / 2, yArco, subida);
  s.lineTo(x1, yArco);
  s.lineTo(x1, alto);
  s.closePath();
  return s;
}

/**
 * Builds a vertical cylindrical hinge pin starting at `(x, y, z)` and extending upward.
 *
 * @param x - X coordinate in meters.
 * @param y - Bottom Y coordinate in meters.
 * @param z - Z coordinate in meters.
 * @param largo - Pin length in meters.
 * @returns Lathe geometry for the hinge pin.
 */
export function perno(x: number, y: number, z: number, largo: number) {
  return torneado(
    [
      [0, 0],
      [0.005, 0],
      [0.005, largo],
      [0, largo],
    ],
    12,
  ).translate(x, y, z);
}
