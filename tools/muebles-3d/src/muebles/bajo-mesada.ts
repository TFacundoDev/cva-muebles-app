import { BoxGeometry, BufferAttribute, type BufferGeometry, PlaneGeometry, Shape } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { agregar, correrOrigen, crearPieza, type Mueble, type Pieza } from '../modelo.js';
import { cajaCajon } from '../piezas/cajones.js';
import { arco, bastidor, perno, travesanoArco } from '../piezas/puertas.js';
import { caja, rect, tabla } from '../piezas/tablas.js';
import { ruido } from '../piezas/texturas.js';
import { tirador } from '../piezas/tiradores.js';

/**
 * Reference dimensions in meters for the under-counter cabinet (150 × 90 × 56 cm).
 *
 * @remarks
 * Sketch-derived example dimensions; verify against the physical piece before publishing.
 */
export const MEDIDAS = {
  /** Overall countertop width (widest span of the unit). */
  ancho: 1.5,
  /** Total unit height including the granite countertop. */
  alto: 0.9,
  /** Countertop depth (~59.7 cm including front knobs). */
  fondoMesada: 0.56,
  espesorMesada: 0.032,
  /** Cabinet carcass width beneath the countertop. */
  anchoCuerpo: 1.44,
  /** Front face Z coordinate of the cabinet carcass. */
  frente: 0.25,
  fondo: -0.27,
  espesorPuerta: 0.022,
  /** X coordinate dividing the glazed door bay from the right-hand bay. */
  division: -0.2,
} as const;

const { ancho: W, alto: H, fondoMesada: D, espesorMesada: LOSA, frente: ZF, fondo: ZB, espesorPuerta: T } = MEDIDAS;
const X = MEDIDAS.anchoCuerpo / 2;
const TECHO = H - LOSA;
const MID = MEDIDAS.division;
/** Espesor del marco del frente. */
const MARCO = 0.022;
/** Las puertas van apenas delante del marco, para que no se toquen al cerrar. */
const Z_PUERTA = ZF + 0.001;
const Y_PUERTA = 0.085;
const Y_TECHO_PUERTA = TECHO - 0.03;
/** Ancho del hueco a la derecha de la división (dos puertas con arco y el cajón arriba). */
const HUECO = X - 0.012 - (MID + 0.012);

/** Marco del frente, piso, fondo, división y estantes. No se mueve. */
function cuerpo(): Pieza {
  const p = crearPieza('cuerpo');
  const zm = ZF - MARCO;
  agregar(
    p,
    'madera',
    caja(-X, 0, zm, -X + 0.045, TECHO, ZF),
    caja(X - 0.045, 0, zm, X, TECHO, ZF),
    caja(MID - 0.02, 0.09, zm, MID + 0.02, TECHO, ZF),
    caja(-X + 0.045, TECHO - 0.045, zm, X - 0.045, TECHO, ZF, 'h'),
    caja(-X + 0.045, 0.06, zm, X - 0.045, 0.105, ZF, 'h'),
    caja(MID + 0.02, 0.602, zm, X - 0.045, 0.632, ZF, 'h'),
  );
  agregar(
    p,
    'interior',
    caja(-X + 0.02, 0.085, ZB, X - 0.02, 0.1, zm, 'h'),
    caja(-X + 0.02, 0.085, ZB, X - 0.02, TECHO, ZB + 0.01),
    caja(MID - 0.008, 0.1, ZB + 0.01, MID + 0.008, TECHO, zm),
    caja(-X + 0.02, 0.46, ZB + 0.01, MID - 0.008, 0.474, ZF - 0.05, 'h'),
    caja(MID + 0.008, 0.59, ZB + 0.01, X - 0.02, 0.602, zm, 'h'),
  );
  return p;
}

/** Lateral machimbrado: un parante atrás, un zócalo y seis tablas verticales encastradas. */
function lateral(lado: -1 | 1): Pieza {
  const p = crearPieza(lado < 0 ? 'lateral-izq' : 'lateral-der', [lado * 0.3, 0, 0]);
  const a = lado * X;
  const i = lado * (X - 0.018);
  const [x0, x1] = [Math.min(a, i), Math.max(a, i)];
  agregar(p, 'madera', caja(x0, 0, ZB, x1, TECHO, ZB + 0.045), caja(x0, 0.06, ZB + 0.045, x1, 0.105, ZF - MARCO, 'h'));
  const n = 6;
  const z0 = ZB + 0.045;
  const w = (ZF - MARCO - z0) / n;
  for (let k = 0; k < n; k++) {
    const g = tabla(rect(0, 0, w - 0.001, TECHO - 0.105), 0, 0.013, 'v', { semilla: k * 2 + lado })
      .rotateY((lado * Math.PI) / 2)
      .translate(lado * (X - 0.018), 0.105, lado > 0 ? z0 + w * (k + 1) : z0 + w * k);
    agregar(p, 'madera', g);
  }
  return p;
}

/** Puerta vidriada con arco de hombros curvos. Gira sobre su borde izquierdo. */
function puertaVidrio(): Pieza {
  const w = 0.49;
  const h = Y_TECHO_PUERTA - Y_PUERTA;
  const sw = 0.062;
  const [x0, x1, c, r, y] = [sw, w - sw, w / 2, 0.112, h - 0.165];
  const s = new Shape();
  s.moveTo(x0, h);
  s.lineTo(x0, y);
  s.quadraticCurveTo(c - r - 0.03, y + 0.004, c - r - 0.012, y + 0.04);
  s.quadraticCurveTo(c - r - 0.01, y + 0.052, c - r + 0.008, y + 0.05);
  s.bezierCurveTo(c - r + 0.03, y + 0.115, c - 0.05, y + 0.128, c, y + 0.128);
  s.bezierCurveTo(c + 0.05, y + 0.128, c + r - 0.03, y + 0.115, c + r - 0.008, y + 0.05);
  s.quadraticCurveTo(c + r + 0.01, y + 0.052, c + r + 0.012, y + 0.04);
  s.quadraticCurveTo(c + r + 0.03, y + 0.004, x1, y);
  s.lineTo(x1, h);
  s.closePath();

  const p = crearPieza('puerta-vidrio', [-0.06, 0, 0.42], [-X + 0.012, Y_PUERTA, Z_PUERTA]);
  p.apertura = -1.9;
  p.bisagra = 'izq';
  agregar(p, 'madera', ...bastidor(w, h, sw, 0.062, s, T), tirador(w - sw / 2, h - 0.13, T));
  agregar(p, 'vidrio', caja(sw - 0.005, 0.05, 0.005, w - sw + 0.005, h - 0.03, 0.009));
  agregar(p, 'metal', perno(-0.003, 0.1, 0.012, 0.04), perno(-0.003, h - 0.16, 0.012, 0.04));
  return p;
}

/** Puerta con arco y tablero en relieve. La derecha gira sobre su borde exterior. */
function puertaArco(lado: 'izq' | 'der'): Pieza {
  const der = lado === 'der';
  const w = HUECO / 2 - 0.002;
  const h = 0.6 - Y_PUERTA;
  const sw = 0.066;
  const [x0, x1, c, y, subida] = [sw, w - sw, w / 2, h - 0.125, 0.062];

  // Tablero en relieve: sigue el arco del travesaño, unos milímetros adentro
  const e = 0.004;
  const tablero = new Shape();
  tablero.moveTo(x1 - e, sw + e);
  tablero.lineTo(x0 + e, sw + e);
  tablero.lineTo(x0 + e, y - e);
  arco(tablero, x0 + e, x1 - e, c, y - e, subida);
  tablero.lineTo(x1 - e, y - e);
  tablero.closePath();

  const p = crearPieza(
    `puerta-arco-${lado}`,
    [der ? 0.05 : 0, 0, 0.42],
    [MID + 0.012 + (der ? w + 0.004 : 0), Y_PUERTA, Z_PUERTA],
  );
  agregar(
    p,
    'madera',
    ...bastidor(w, h, sw, sw, travesanoArco(w, h, sw, y, subida), T),
    caja(x0 - 0.005, 0.05, 0.002, x1 + 0.005, h - 0.05, 0.007),
    tabla(tablero, 0.004, 0.015, 'v', { bisel: 0.026, biselEspesor: 0.009 }),
    tirador(der ? sw / 2 : w - sw / 2, h - 0.075, T, 0.92),
  );
  const xp = der ? w + 0.003 : -0.003;
  agregar(p, 'metal', perno(xp, 0.09, 0.012, 0.036), perno(xp, h - 0.13, 0.012, 0.036));
  if (der) {
    // La bisagra queda a la derecha: se corre el origen a ese borde
    correrOrigen(p, -w);
    p.apertura = 1.9;
  } else {
    p.apertura = -1.75;
  }
  p.bisagra = lado;
  return p;
}

function cajon(): Pieza {
  const w = HUECO;
  const h = Y_TECHO_PUERTA - 0.612;
  const p = crearPieza('cajon', [0, 0, 0.3], [MID + 0.012, 0.612, Z_PUERTA]);
  p.recorrido = 0.3;
  agregar(
    p,
    'madera',
    tabla(rect(0, 0, w, h), 0, T, 'h', { bisel: 0.012, biselEspesor: 0.007 }),
    tirador(w / 2, h / 2, T, 1.2),
  );
  agregar(p, 'interior', ...cajaCajon(w, 0.44));
  return p;
}

/**
 * Mesada de granito con el canto del frente sin pulir. El original subdividía toda la caja
 * (28.320 triángulos); acá solo el frente y la base, que comparten ese canto, y el fondo
 * es un solo rectángulo.
 */
function mesada(): Pieza {
  const NX = 180;
  const NY = 5;
  const losa = new BoxGeometry(W, LOSA, D, NX, NY, 1);
  // Sin la cara de atrás (la última del BoxGeometry): se reemplaza por dos triángulos
  const atras = losa.groups[5];
  const indices = losa.getIndex();
  if (!indices) throw new Error('BoxGeometry sin índices');
  losa.setIndex(Array.from(indices.array).slice(0, atras.start));
  losa.clearGroups();

  const pos = losa.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    // El borde de arriba queda recto; de ahí para abajo, el canto se come hasta 1 cm
    if (z > D / 2 - 1e-4 && y < LOSA / 2 - 1e-4) pos.setZ(i, z - 0.001 - ruido(x * 90 + 50, y * 160 + 9) * 0.009);
  }
  losa.computeVertexNormals();

  const fondo = new PlaneGeometry(W, LOSA)
    .rotateY(Math.PI)
    .translate(0, 0, -D / 2)
    .toNonIndexed();
  const geo = unirConUV([losa.toNonIndexed(), fondo]).translate(0, TECHO + LOSA / 2, 0.005);
  const p = crearPieza('mesada', [0, 0.3, 0]);
  agregar(p, 'granito', geo);
  return p;
}

/** La textura del granito se estira una vez sobre la mesada, con los cantos continuando la cara. */
function unirConUV(geos: BufferGeometry[]): BufferGeometry {
  for (const g of geos) {
    const p = g.getAttribute('position');
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      uv[i * 2] = x / W + 0.5 + (y - LOSA / 2) * 0.4;
      uv[i * 2 + 1] = 0.5 - z / D + (y - LOSA / 2) * 1.5;
    }
    g.setAttribute('uv', new BufferAttribute(uv, 2));
  }
  const unida = mergeGeometries(geos, false);
  if (!unida) throw new Error('No se pudo armar la mesada');
  return unida;
}

/**
 * Builds the `bajo-mesada` under-counter kitchen cabinet with a glazed door,
 * twin arched panel doors, a drawer, and a granite countertop.
 *
 * @returns Assembled `Mueble` definition for the under-counter cabinet.
 */
export function bajoMesada(): Mueble {
  return {
    nombre: 'bajo-mesada',
    piezas: [
      cuerpo(),
      lateral(-1),
      lateral(1),
      puertaVidrio(),
      puertaArco('izq'),
      puertaArco('der'),
      cajon(),
      mesada(),
    ],
  };
}
