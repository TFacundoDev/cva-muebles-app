import { caja } from './tablas.js';

/**
 * Creates the interior drawer box (bottom, sides, and back) extending from `z = 0` toward `-fondo`.
 *
 * @remarks
 * Side margins leave clearance for drawer slides against the cabinet carcass.
 *
 * @param ancho - Front bay width in meters.
 * @param fondo - Drawer depth in meters.
 * @param alto - Side wall height in meters.
 * @returns Array of box geometries forming the drawer interior.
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
