/**
 * Coordinate of a measured point: a number in meters, a measure name, or a sum of both
 * (`"ancho"`, `"-fondo"`, `"ancho - 0.02"`).
 */
export type Coordenada = number | string;

/** Point of the furniture and the pixel where the photo shows it: `[x, y, z, pixelX, pixelY]`. */
export type Punto = [x: Coordenada, y: Coordenada, z: Coordenada, px: number, py: number];

/** Uncropped photo with the points read from it. */
export interface Foto {
  nombre: string;
  /** Photo size in pixels, `[width, height]`, in the orientation used to read the points. */
  tamano: [number, number];
  puntos: Punto[];
}

/**
 * Input of {@link ajustarMedidas}.
 *
 * @remarks
 * Meters. X grows from the left edge, Y from the floor, and Z towards the viewer with `0` at the
 * front face, so the back of the piece is `"-fondo"`.
 */
export interface Pedido {
  /** Measures that are certain. At least one, because photos alone carry no scale. */
  conocidas: Record<string, number>;
  /** Measures to solve, with a rough starting value. */
  incognitas: Record<string, number>;
  fotos: Foto[];
}

/** Solved measure with the range it takes when the focal length is off by 20 %. */
export interface Medida {
  valor: number;
  min: number;
  max: number;
}

/** Where a photo was taken from, in the terms `<model-viewer>` uses. */
export interface Camara {
  nombre: string;
  /** Horizontal angle in degrees: positive when the photo was taken from the right. */
  theta: number;
  /** Vertical angle in degrees: 90 is level, less is from above. */
  phi: number;
  /** Distance to the center of the measured points, in meters. */
  distancia: number;
  /** Vertical field of view in degrees. */
  campo: number;
}

/** Solution returned by {@link ajustarMedidas}. */
export interface Ajuste {
  medidas: Record<string, Medida>;
  camaras: Camara[];
  /** Root mean square distance between the marked and the computed pixels. */
  error: number;
  /** Points sorted by distance to their computed pixel, worst first. */
  desvios: { foto: string; punto: string; pixeles: number }[];
}

type Valores = Record<string, number>;
type Evaluar = (v: Valores) => number;

/** Convierte una coordenada en una función de las medidas; falla si nombra una que no existe. */
function leerCoordenada(c: Coordenada, nombres: Set<string>, usados: Set<string>): Evaluar {
  if (typeof c === 'number') return () => c;
  const texto = c.replaceAll(/\s+/g, '');
  const terminos = [...texto.matchAll(/([+-]?)([\p{L}_][\p{L}\p{N}_]*|\d*\.?\d+)/gu)];
  if (!terminos.length || terminos.map((t) => t[0]).join('') !== texto || terminos.slice(1).some((t) => !t[1])) {
    throw new Error(`No se entiende la coordenada "${c}"`);
  }
  const partes = terminos.map(([, signo, valor]) => {
    const s = signo === '-' ? -1 : 1;
    if (/^[\d.]/.test(valor)) return () => s * Number(valor);
    if (!nombres.has(valor)) throw new Error(`La medida "${valor}" no está en "conocidas" ni en "incognitas"`);
    usados.add(valor);
    return (v: Valores) => s * v[valor];
  });
  return (v) => partes.reduce((suma, parte) => suma + parte(v), 0);
}

/** Giro, inclinación, rolido, posición de la cámara y logaritmo de la focal sobre el lado mayor. */
const POR_FOTO = 7;
const FOCAL = 6;
/** Focal inicial: la de un celular con un poco de zoom. */
const FOCAL_INICIAL = Math.log(1.2);

/** Pixel donde la cámara `p[desde..]` ve el punto. */
function proyectar([px, py, pz]: number[], p: number[], desde: number, [w, h]: [number, number]): [number, number] {
  const [giro, inclinacion, rolido, cx, cy, cz, focal] = p.slice(desde, desde + POR_FOTO);
  const [dx, dy, dz] = [px - cx, py - cy, pz - cz];
  const x1 = dx * Math.cos(giro) + dz * Math.sin(giro);
  const z1 = -dx * Math.sin(giro) + dz * Math.cos(giro);
  const y1 = dy * Math.cos(inclinacion) - z1 * Math.sin(inclinacion);
  const z2 = dy * Math.sin(inclinacion) + z1 * Math.cos(inclinacion);
  const x2 = x1 * Math.cos(rolido) - y1 * Math.sin(rolido);
  const y2 = x1 * Math.sin(rolido) + y1 * Math.cos(rolido);
  // Un punto detrás de la cámara daría una imagen invertida: se lo deja apenas adelante
  const f = (Math.exp(focal) * Math.max(w, h)) / Math.max(-z2, 1e-3);
  return [w / 2 + f * x2, h / 2 - f * y2];
}

const cuadrados = (r: number[]) => r.reduce((s, x) => s + x * x, 0);

/** Resuelve `A·x = b` por eliminación de Gauss con pivoteo. Modifica los dos argumentos. */
function resolver(A: number[][], b: number[]): number[] {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let mayor = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[mayor][i])) mayor = k;
    [A[i], A[mayor]] = [A[mayor], A[i]];
    [b[i], b[mayor]] = [b[mayor], b[i]];
    for (let k = i + 1; k < n; k++) {
      const f = A[k][i] / A[i][i];
      for (let j = i; j < n; j++) A[k][j] -= f * A[i][j];
      b[k] -= f * b[i];
    }
  }
  for (let i = n - 1; i >= 0; i--) {
    for (let j = i + 1; j < n; j++) b[i] -= A[i][j] * b[j];
    b[i] /= A[i][i];
  }
  return b;
}

/** Mínimos cuadrados de Levenberg-Marquardt, moviendo solo los parámetros `libres`. */
function minimizar(residuos: (p: number[]) => number[], inicio: number[], libres: number[]) {
  let p = inicio;
  let r = residuos(p);
  let e = cuadrados(r);
  let freno = 1e-2;
  for (let vuelta = 0; vuelta < 400 && freno < 1e12; vuelta++) {
    const J = libres.map((i) => {
      const paso = 1e-5 * Math.max(1, Math.abs(p[i]));
      return residuos(p.with(i, p[i] + paso)).map((y, k) => (y - r[k]) / paso);
    });
    const A = J.map((a, i) =>
      J.map((b, j) => {
        const s = a.reduce((suma, x, k) => suma + x * b[k], 0);
        return i === j ? s * (1 + freno) + 1e-9 : s;
      }),
    );
    const d = resolver(
      A,
      J.map((a) => -a.reduce((suma, x, k) => suma + x * r[k], 0)),
    );
    const q = [...p];
    libres.forEach((i, k) => {
      q[i] += d[k];
    });
    const rq = residuos(q);
    const eq = cuadrados(rq);
    if (!(eq < e)) {
      freno *= 4;
      continue;
    }
    const mejora = e - eq;
    [p, r, e] = [q, rq, eq];
    freno = Math.max(freno / 5, 1e-9);
    if (mejora < 1e-9 * e + 1e-12) break;
  }
  return { p, e };
}

const rango = (desde: number, cuantos: number) => Array.from({ length: cuantos }, (_, i) => desde + i);
const grados = (rad: number) => (rad * 180) / Math.PI;

/**
 * Solves the measures of a piece from the perspective of one or more photos.
 *
 * @remarks
 * Finds at once every camera and every unknown measure that best explain where the points appear.
 * Photos from different sides share the measures, which is what makes the depth reliable.
 *
 * @param pedido - Known measures, unknowns with a rough value, and the points of each photo.
 * @returns Solved measures with their range, the camera of each photo, and the point deviations.
 * @throws Error when the input is inconsistent or has too few points to be solved.
 */
export function ajustarMedidas({ conocidas, incognitas, fotos }: Pedido): Ajuste {
  const nombres = Object.keys(incognitas);
  const repetidas = nombres.filter((n) => Object.hasOwn(conocidas, n));
  if (repetidas.length) throw new Error(`Están en "conocidas" y en "incognitas" a la vez: ${repetidas.join(', ')}`);
  for (const [n, valor] of [...Object.entries(conocidas), ...Object.entries(incognitas)]) {
    if (!Number.isFinite(valor)) throw new Error(`La medida "${n}" tiene que ser un número en metros`);
  }
  for (const f of fotos) {
    if (f.tamano?.length !== 2 || !f.tamano.every((lado) => Number.isFinite(lado) && lado > 0)) {
      throw new Error(`La foto "${f.nombre}" necesita "tamano": [ancho, alto] en píxeles`);
    }
    // Un píxel que no es número daría un resultado vacío sin decir dónde está el error
    const malo = f.puntos.find((q) => q.length !== 5 || !Number.isFinite(q[3]) || !Number.isFinite(q[4]));
    if (malo) throw new Error(`Punto mal escrito en la foto "${f.nombre}": ${JSON.stringify(malo)}`);
  }
  const usados = new Set<string>();
  const todos = new Set([...Object.keys(conocidas), ...nombres]);
  const puntos = fotos.map((f) =>
    f.puntos.map(([x, y, z, px, py]) => ({
      punto: `${x}, ${y}, ${z}`,
      ejes: [x, y, z].map((c) => leerCoordenada(c, todos, usados)),
      px,
      py,
    })),
  );
  if (!Object.keys(conocidas).some((n) => usados.has(n) && conocidas[n] !== 0)) {
    throw new Error('Hace falta al menos un punto que use una medida conocida: las fotos solas no dan la escala');
  }
  const sueltas = nombres.filter((n) => !usados.has(n));
  if (sueltas.length) throw new Error(`Ningún punto usa: ${sueltas.join(', ')}`);
  for (const f of fotos) {
    if (f.puntos.length < 4) throw new Error(`La foto "${f.nombre}" necesita al menos 4 puntos`);
  }
  const datos = 2 * puntos.flat().length;
  const parametros = nombres.length + POR_FOTO * fotos.length;
  if (datos < parametros) {
    throw new Error(`Faltan puntos: hay ${datos / 2} y hacen falta al menos ${Math.ceil(parametros / 2)}`);
  }

  const valores = (p: number[]): Valores => ({ ...conocidas, ...Object.fromEntries(nombres.map((n, i) => [n, p[i]])) });
  const desde = (foto: number) => nombres.length + POR_FOTO * foto;
  const ubicar = (foto: number, v: Valores) => puntos[foto].map((q) => q.ejes.map((eje) => eje(v)));
  const residuosDe = (foto: number, p: number[]) =>
    ubicar(foto, valores(p)).flatMap((X, k) => {
      const [x, y] = proyectar(X, p, desde(foto), fotos[foto].tamano);
      return [x - puntos[foto][k].px, y - puntos[foto][k].py];
    });
  const residuos = (p: number[]) => [
    ...fotos.flatMap((_, i) => residuosDe(i, p)),
    // Empuje débil para que las focales de las fotos se parezcan: suelen ser del mismo celular
    ...fotos.slice(1).map((_, i) => 3 * (p[desde(i + 1) + FOCAL] - p[desde(i) + FOCAL])),
  ];

  /** Centro y diagonal de la caja que encierra una lista de puntos. */
  const encerrar = (lista: number[][]) => {
    const min = lista[0].map((_, eje) => Math.min(...lista.map((q) => q[eje])));
    const max = lista[0].map((_, eje) => Math.max(...lista.map((q) => q[eje])));
    return { centro: min.map((m, eje) => (m + max[eje]) / 2), largo: Math.hypot(...min.map((m, eje) => max[eje] - m)) };
  };

  // Primero cada cámara por separado, probando desde la izquierda, de frente y desde la derecha
  let p = [...Object.values(incognitas), ...fotos.flatMap(() => new Array<number>(POR_FOTO).fill(0))];
  fotos.forEach((f, i) => {
    const { centro, largo } = encerrar(ubicar(i, valores(p)));
    const enFoto = encerrar(puntos[i].map((q) => [q.px, q.py]));
    const d = (Math.exp(FOCAL_INICIAL) * Math.max(...f.tamano) * largo) / Math.max(enFoto.largo, 1);
    const intentos = [0.6, 0, -0.6].map((giro) => {
      const [cx, cy, cz] = centro;
      const camara = [giro, 0, 0, cx - d * Math.sin(giro), cy, cz + d * Math.cos(giro), FOCAL_INICIAL];
      return minimizar((q) => residuosDe(i, q), p.toSpliced(desde(i), POR_FOTO, ...camara), rango(desde(i), POR_FOTO));
    });
    p = intentos.reduce((mejor, otro) => (otro.e < mejor.e ? otro : mejor)).p;
  });

  const mejor = minimizar(residuos, p, rango(0, p.length)).p;
  // La focal es lo que peor se deduce de una foto: se repite con otra para ver cuánto cambia el resultado
  const focales = fotos.map((_, i) => desde(i) + FOCAL);
  const libres = rango(0, p.length).filter((i) => !focales.includes(i));
  const alternativas = [0.8, 1.2].map((k) => {
    const corrido = mejor.map((x, i) => (focales.includes(i) ? x + Math.log(k) : x));
    return minimizar(residuos, corrido, libres).p;
  });

  const desvios = fotos
    .flatMap((f, i) => {
      const r = residuosDe(i, mejor);
      return puntos[i].map((q, k) => ({
        foto: f.nombre,
        punto: q.punto,
        pixeles: Math.hypot(r[2 * k], r[2 * k + 1]),
      }));
    })
    .sort((a, b) => b.pixeles - a.pixeles);

  const { centro } = encerrar(fotos.flatMap((_, i) => ubicar(i, valores(mejor))));
  return {
    medidas: Object.fromEntries(
      nombres.map((n, i) => {
        const casos = [mejor, ...alternativas].map((q) => q[i]);
        return [n, { valor: mejor[i], min: Math.min(...casos), max: Math.max(...casos) }];
      }),
    ),
    camaras: fotos.map((f, i) => {
      const [dx, dy, dz] = centro.map((c, eje) => mejor[desde(i) + 3 + eje] - c);
      const distancia = Math.hypot(dx, dy, dz);
      const focal = Math.exp(mejor[desde(i) + FOCAL]) * Math.max(...f.tamano);
      return {
        nombre: f.nombre,
        theta: grados(Math.atan2(dx, dz)),
        phi: grados(Math.acos(dy / distancia)),
        distancia,
        campo: grados(2 * Math.atan(f.tamano[1] / 2 / focal)),
      };
    }),
    error: Math.sqrt(desvios.reduce((s, d) => s + d.pixeles ** 2, 0) / desvios.length),
    desvios,
  };
}
