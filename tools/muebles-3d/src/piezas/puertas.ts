import { Shape } from 'three';
import { rect, tabla, torneado } from './tablas.js';

/**
 * Bastidor de una puerta: dos montantes, el travesaño de abajo y el de arriba con la
 * forma que se quiera (arco, hombros). El origen queda en la esquina inferior izquierda,
 * que es donde va la bisagra de una puerta que abre hacia la izquierda.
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
 * Agrega a la forma un arco rebajado entre a y b, con la cima en c. Lo usan el travesaño
 * de arriba y el tablero en relieve, por eso es una función aparte.
 */
export function arco(s: Shape, a: number, b: number, c: number, y: number, subida: number): void {
  s.lineTo(a + 0.03, y);
  s.bezierCurveTo(a + 0.07, y + subida * 0.9, c - 0.05, y + subida, c, y + subida);
  s.bezierCurveTo(c + 0.05, y + subida, b - 0.07, y + subida * 0.9, b - 0.03, y);
}

/** Travesaño superior con arco: el hueco queda abajo, la madera arriba. */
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

/** Perno metálico de bisagra, vertical, desde (x, y, z) hacia arriba. */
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
