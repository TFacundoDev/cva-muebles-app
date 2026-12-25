import { torneado } from './tablas.js';

/** Perfil del tirador torneado [radio, altura], en metros, a escala 1. */
const PERFIL_TIRADOR: [number, number][] = [
  [0, 0],
  [0.013, 0],
  [0.014, 0.004],
  [0.008, 0.008],
  [0.007, 0.015],
  [0.012, 0.019],
  [0.0175, 0.024],
  [0.019, 0.03],
  [0.016, 0.036],
  [0.009, 0.0395],
  [0, 0.0405],
];

/** Protrusion length in meters of a turned wood knob at scale `1`. */
export const LARGO_TIRADOR = 0.0405;

/**
 * Creates a turned wooden knob protruding along `+Z` from the given attachment point.
 *
 * @param x - X coordinate of the knob base in meters.
 * @param y - Y coordinate of the knob base in meters.
 * @param z - Z coordinate of the knob base in meters.
 * @param escala - Uniform scale multiplier applied to the base profile.
 * @returns Positioned `LatheGeometry` for the knob.
 */
export function tirador(x: number, y: number, z: number, escala = 1) {
  return torneado(
    PERFIL_TIRADOR.map(([r, h]) => [r * escala, h * escala]),
    32,
  )
    .rotateX(Math.PI / 2)
    .translate(x, y, z);
}
