import { caja } from './tablas.js';

/**
 * Caja interior de un cajón (piso, costados y fondo), detrás del frente. Va de z = 0 hacia
 * atrás. Los márgenes dejan lugar a las guías contra el cuerpo del mueble.
 */
export function cajaCajon(ancho: number, fondo: number, alto = 0.15) {
  const a = 0.05;
  const b = ancho - 0.06;
  const d = -fondo;
  const e = 0.012;
  return [
    caja(a, 0.03, d, b, 0.04, 0, 'h'),
    caja(a, 0.03, d, a + e, alto, 0),
    caja(b - e, 0.03, d, b, alto, 0),
    caja(a, 0.03, d, b, alto, d + e, 'h'),
  ];
}
