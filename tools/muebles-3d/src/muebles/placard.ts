import { Shape } from 'three';
import { agregar, correrOrigen, crearPieza, type Mueble, type Pieza } from '../modelo.js';
import { cajaCajon } from '../piezas/cajones.js';
import { marcoInglete, perno } from '../piezas/puertas.js';
import { caja, proyectarVeta, rect, tabla } from '../piezas/tablas.js';
import { tirador } from '../piezas/tiradores.js';

/**
 * Reference dimensions in meters for the three-door wardrobe (162 × 200 × 54 cm).
 *
 * @remarks
 * Only the height comes from the owner, and it is approximate. Every other value was solved from
 * the perspective of two photos with that height fixed, so check them against the real piece.
 */
export const MEDIDAS = {
  ancho: 1.62,
  alto: 2,
  /** Carcass depth, without the doors and knobs that sit in front of it. */
  fondo: 0.54,
  /** Top of the compartment floor, right above the drawers. */
  piso: 0.701,
  /** Top of each shelf in the left bay. */
  estantes: [1.11, 1.534],
} as const;

const { ancho: W, alto: H, fondo: D, piso: PISO } = MEDIDAS;
/** Cara de adelante del marco; las puertas y los cajones apoyan delante. */
const ZF = 0.25;
const ZB = ZF - D;
/** Espesor de las tablas del cuerpo. */
const E = 0.022;
const Z_FRENTE = ZF + 0.001;
const ESPESOR_FRENTE = 0.022;
/** Las medidas del frente se cuentan desde el borde izquierdo; el modelo va centrado. */
const x = (desdeIzquierda: number) => desdeIzquierda - W / 2;

/** Límites del panel que separa el lado de los estantes del lado alto. */
const DIV = [1.08, 1.102] as const;
const TECHO_ZOCALO = 0.137;

/** Listón del marco del frente, medido desde el borde izquierdo del mueble. */
const liston = (x0: number, y0: number, x1: number, y1: number, dir: 'v' | 'h') =>
  caja(x(x0), y0, ZF - E, x(x1), y1, ZF, dir);

/** Tablas que van del fondo al frente, una al lado de la otra, con la junta marcada. */
function entablonado(x0: number, x1: number, techo: number, z0: number, z1: number) {
  const n = Math.round((x1 - x0) / 0.13);
  const w = (x1 - x0) / n;
  return Array.from({ length: n }, (_, k) =>
    tabla(rect(0, 0, w, z1 - z0), 0.002, 0.016, 'v', { bisel: 0.002, semilla: k + x0 * 10 + techo })
      .rotateX(-Math.PI / 2)
      .translate(x(x0) + w * k, techo - 0.018, z1),
  );
}

/** Bordes de las puertas y los cajones, medidos desde la izquierda y desde el piso. */
type Borde = [x0: number, y0: number, x1: number, y1: number];
const FRENTES = {
  'puerta-izq': [0.01, 0.677, 0.522, 1.935],
  'puerta-centro': [0.538, 0.677, 1.082, 1.935],
  'puerta-der': [1.098, 0.677, 1.61, 1.935],
  'puerta-chica': [1.098, 0.139, 1.61, 0.652],
  'cajon-chico-izq': [0.016, 0.493, 0.518, 0.649],
  'cajon-chico-der': [0.552, 0.493, 1.062, 0.649],
  'cajon-medio': [0.016, 0.314, 1.062, 0.472],
  'cajon-abajo': [0.016, 0.139, 1.062, 0.293],
} satisfies Record<string, Borde>;
type Frente = keyof typeof FRENTES;

/** Línea de sombra sobre el marco, alrededor de una puerta o cajón: asoma 3 mm. */
function contorno([x0, y0, x1, y1]: Borde) {
  const perfil: [number, number][] = [
    [0, 0],
    [0, 0.0006],
    [0.007, 0.0006],
    [0.007, 0],
  ];
  return marcoInglete(x1 - x0 + 0.006, y1 - y0 + 0.006, perfil).map((g) => g.translate(x(x0) - 0.003, y0 - 0.003, ZF));
}

/** Marco del frente, techo, división, pisos, estantes y fondo. No se mueve. */
function cuerpo(): Pieza {
  const p = crearPieza('cuerpo');
  const zi = ZF - E;
  const zf = ZB + 0.008;
  agregar(
    p,
    'madera',
    // Marco del frente: los listones verticales van entre los horizontales, sin superponerse
    liston(0, 1.92, W, H, 'h'),
    liston(E, TECHO_ZOCALO - 0.049, W - E, TECHO_ZOCALO + 0.012, 'h'),
    liston(E, 0.64, W - E, PISO, 'h'),
    liston(E, PISO, 0.034, 1.92, 'v'),
    liston(E, 0.149, 0.034, 0.64, 'v'),
    liston(W - 0.034, PISO, W - E, 1.92, 'v'),
    liston(W - 0.034, 0.149, W - E, 0.64, 'v'),
    liston(0.518, PISO, 0.566, 1.92, 'v'),
    liston(1.066, PISO, 1.116, 1.92, 'v'),
    liston(1.05, 0.149, 1.116, 0.64, 'v'),
    liston(0.505, 0.5, 0.565, 0.64, 'v'),
    liston(0.034, 0.285, 1.05, 0.322, 'h'),
    liston(0.034, 0.465, 1.05, 0.5, 'h'),
    // Techo, división y piso de abajo
    caja(x(E), H - E, zf, x(W - E), H, zi, 'h'),
    caja(x(DIV[0]), TECHO_ZOCALO, zf, x(DIV[1]), H - E, zi),
    caja(x(E), TECHO_ZOCALO - 0.02, zf, x(W - E), TECHO_ZOCALO, zi, 'h'),
    // Pisos de los dos lados
    ...entablonado(E, DIV[0], PISO, zf, zi),
    ...entablonado(DIV[1], W - E, PISO, zf, zi),
  );
  for (const y of MEDIDAS.estantes) {
    agregar(
      p,
      'madera',
      ...entablonado(E, DIV[0], y, zf, zi - 0.02),
      caja(x(E), y - 0.026, zi - 0.02, x(DIV[0]), y, zi, 'h'),
    );
  }
  agregar(p, 'junta', ...Object.values(FRENTES).flatMap((borde) => contorno(borde as Borde)));
  agregar(p, 'terciado', caja(x(E), TECHO_ZOCALO - 0.02, ZB + 0.001, x(W - E), H - 0.002, zf, 'h'));
  return p;
}

/** Lateral de una pieza, con las patas recortadas abajo en curva. */
function lateral(lado: 'izq' | 'der'): Pieza {
  const p = crearPieza(`lateral-${lado}`, [lado === 'izq' ? -0.35 : 0.35, 0, 0]);
  // Contorno visto de costado: 0 es el frente y D el fondo. Arriba deja lugar al listón del frente
  const s = new Shape();
  s.moveTo(0, 0);
  s.lineTo(0, 1.92);
  s.lineTo(E, 1.92);
  s.lineTo(E, H);
  s.lineTo(D, H);
  s.lineTo(D, 0);
  s.lineTo(D - 0.055, 0);
  s.bezierCurveTo(D - 0.055, 0.045, D - 0.07, 0.085, D - 0.105, 0.085);
  s.bezierCurveTo(D - 0.13, 0.085, D - 0.125, 0.06, D - 0.165, 0.06);
  s.lineTo(0.165, 0.06);
  s.bezierCurveTo(0.125, 0.06, 0.13, 0.085, 0.105, 0.085);
  s.bezierCurveTo(0.07, 0.085, 0.055, 0.045, 0.055, 0);
  s.closePath();
  const geo = tabla(s, 0.002, E - 0.002, 'v', { bisel: 0.002, semilla: lado === 'izq' ? 3 : 8 })
    .rotateY(Math.PI / 2)
    .translate(x(lado === 'izq' ? 0 : W - E), 0, ZF);
  agregar(p, 'madera', geo);
  return p;
}

/** Tirador torneado con la veta a la misma escala que el resto de la madera. */
const perilla = (xp: number, y: number) => proyectarVeta(tirador(xp, y, ESPESOR_FRENTE, 1.08), 'v', xp + y);

/** Ancho del bastidor de las puertas, con la moldura incluida. */
const MARCO = 0.08;
/** Corte del bastidor: canto, cara lisa y moldura que baja hasta el machimbre. */
const PERFIL: [number, number][] = [
  [0, 0],
  [0, ESPESOR_FRENTE - 0.003],
  [0.003, ESPESOR_FRENTE],
  [MARCO - 0.02, ESPESOR_FRENTE],
  [MARCO - 0.015, ESPESOR_FRENTE - 0.0045],
  [MARCO - 0.007, ESPESOR_FRENTE - 0.006],
  [MARCO, 0.013],
  [MARCO, 0],
];

interface Hoja {
  nombre: Frente;
  bisagra: 'izq' | 'der';
  /** Alturas del tirador y de las bisagras, medidas desde el piso. */
  yTirador: number;
  yBisagras: number[];
  apertura: number;
}

/** Puerta de bastidor a inglete con tres tablas de machimbre. */
function puerta({ nombre, bisagra, yTirador, yBisagras, apertura }: Hoja): Pieza {
  const [x0, y0, x1, y1] = FRENTES[nombre];
  const w = x1 - x0;
  const h = y1 - y0;
  const der = bisagra === 'der';
  const p = crearPieza(nombre, [0, 0, 0.5], [x(x0), y0, Z_FRENTE]);
  // Las tablas entran 8 mm en el bastidor
  const inicio = MARCO - 0.008;
  const tablon = (w - inicio * 2) / 3;
  agregar(
    p,
    'madera',
    ...marcoInglete(w, h, PERFIL),
    ...[0, 1, 2].map((k) =>
      tabla(rect(inicio + tablon * k, inicio, inicio + tablon * (k + 1), h - inicio), 0.005, 0.007, 'v', {
        bisel: 0.005,
        biselEspesor: 0.004,
        semilla: k * 3 + x0 * 7,
      }),
    ),
    perilla(der ? MARCO / 2 : w - MARCO / 2, yTirador - y0),
  );
  // Ranuras del machimbre y encuentro con la moldura, de los dos lados de la hoja
  const [a, b] = [MARCO - 0.001, 0.0015];
  const ranura = (rx0: number, ry0: number, rx1: number, ry1: number) => caja(rx0, ry0, 0.0008, rx1, ry1, 0.0122);
  agregar(
    p,
    'junta',
    ...[1, 2].map((k) => ranura(inicio + tablon * k - b, a, inicio + tablon * k + b, h - a)),
    ranura(a, a, MARCO + b, h - a),
    ranura(w - MARCO - b, a, w - a, h - a),
    ranura(MARCO + b, a, w - MARCO - b, MARCO + b),
    ranura(MARCO + b, h - MARCO - b, w - MARCO - b, h - a),
  );
  agregar(p, 'metal', ...yBisagras.map((y) => perno(der ? w + 0.003 : -0.003, y - y0, 0.008, 0.045)));
  if (der) correrOrigen(p, -w);
  p.bisagra = bisagra;
  p.apertura = der ? apertura : -apertura;
  return p;
}

/** Cajón de frente liso con el canto apenas matado. */
function cajon(nombre: Frente, recorrido: number): Pieza {
  const [x0, y0, x1, y1] = FRENTES[nombre];
  const w = x1 - x0;
  const p = crearPieza(nombre, [0, 0, 0.35], [x(x0), y0, Z_FRENTE]);
  p.recorrido = recorrido;
  agregar(
    p,
    'madera',
    tabla(rect(0, 0, w, y1 - y0), 0.003, ESPESOR_FRENTE - 0.003, 'h', { bisel: 0.003, semilla: x0 + y0 * 9 }),
    perilla(w / 2, (y1 - y0) / 2),
  );
  agregar(p, 'terciado', ...cajaCajon(w, 0.44, 0.125));
  return p;
}

/**
 * Builds the `placard` wardrobe: three tall tongue-and-groove doors, a small one below, four
 * drawers, two shelves in the left bay, and a pale plywood back.
 *
 * @returns Assembled `Mueble` definition for the wardrobe.
 */
export function placard(): Mueble {
  const altas = { yTirador: 1.285, yBisagras: [0.85, 1.72] };
  return {
    nombre: 'placard',
    tonoPropio: 'pino',
    piezas: [
      cuerpo(),
      lateral('izq'),
      lateral('der'),
      puerta({ nombre: 'puerta-izq', bisagra: 'izq', apertura: 1.85, ...altas }),
      // Abre a unos 90°, como en la foto: si girara más, taparía el lado derecho
      puerta({ nombre: 'puerta-centro', bisagra: 'der', apertura: 1.6, ...altas }),
      puerta({ nombre: 'puerta-der', bisagra: 'der', apertura: 1.85, ...altas }),
      puerta({
        nombre: 'puerta-chica',
        bisagra: 'der',
        apertura: 1.85,
        yTirador: 0.527,
        yBisagras: [0.2, 0.545],
      }),
      // Los de abajo salen más, para que con todos abiertos se vea el interior de cada uno
      cajon('cajon-chico-izq', 0.16),
      cajon('cajon-chico-der', 0.16),
      cajon('cajon-medio', 0.25),
      cajon('cajon-abajo', 0.34),
    ],
  };
}
