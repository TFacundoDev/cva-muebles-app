import sharp from 'sharp';

/** Encoded texture image ready to embed into a `.glb` document. */
export interface Imagen {
  datos: Uint8Array;
  tipo: 'image/jpeg' | 'image/png';
  ancho: number;
  alto: number;
}

/** RGB color triplet `[r, g, b]`. */
export type Rgb = readonly [number, number, number];

/**
 * Deterministic 2D integer hash mapped to `[0, 1]` so generated `.glb` files are reproducible.
 *
 * @param x - Integer X lattice coordinate.
 * @param y - Integer Y lattice coordinate.
 * @returns Deterministic pseudo-random value in `[0, 1]`.
 */
export function hash(x: number, y: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/**
 * Smooth periodic 2D value noise; setting `px` and `py` produces seamlessly tileable textures.
 *
 * @param x - Horizontal sample coordinate.
 * @param y - Vertical sample coordinate.
 * @param px - Horizontal wrapping period.
 * @param py - Vertical wrapping period.
 * @returns Interpolated noise sample in `[0, 1]`.
 */
export function ruido(x: number, y: number, px = 1e6, py = 1e6): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const f = x - i;
  const g = y - j;
  const u = f * f * (3 - 2 * f);
  const v = g * g * (3 - 2 * g);
  const a = ((i % px) + px) % px;
  const b = (a + 1) % px;
  const c = ((j % py) + py) % py;
  const d = (c + 1) % py;
  const p = hash(a, c);
  const q = hash(b, c);
  const r = hash(a, d);
  const s = hash(b, d);
  return p + (q - p) * u + (r - p) * v + (p - q - r + s) * u * v;
}

/**
 * Evaluates a pixel shader callback over an image grid to produce a raw 8-bit RGB buffer.
 *
 * @param ancho - Image width in pixels.
 * @param alto - Image height in pixels.
 * @param fn - Callback receiving normalized `(u, v)` coordinates in `[0, 1)` and returning RGB values.
 * @returns Packed RGB byte buffer (`ancho * alto * 3`).
 */
export function pintar(ancho: number, alto: number, fn: (u: number, v: number) => Rgb): Uint8Array {
  const datos = new Uint8Array(ancho * alto * 3);
  for (let y = 0, k = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++, k += 3) {
      const p = fn(x / ancho, y / alto);
      datos[k] = p[0];
      datos[k + 1] = p[1];
      datos[k + 2] = p[2];
    }
  }
  return datos;
}

/**
 * Compresses a raw RGB buffer into a JPEG {@link Imagen} with `4:4:4` chroma subsampling.
 *
 * @param rgb - Packed 8-bit RGB pixel buffer.
 * @param ancho - Image width in pixels.
 * @param alto - Image height in pixels.
 * @param calidad - JPEG quality factor (1–100).
 * @returns Encoded JPEG image descriptor.
 */
export async function aJpeg(rgb: Uint8Array, ancho: number, alto: number, calidad = 85): Promise<Imagen> {
  const datos = await sharp(rgb, { raw: { width: ancho, height: alto, channels: 3 } })
    .jpeg({ quality: calidad, chromaSubsampling: '4:4:4' })
    .toBuffer();
  return { datos: new Uint8Array(datos), tipo: 'image/jpeg', ancho, alto };
}

const aLineal = (c: number) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const aSrgb = (l: number) => {
  const s = l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, s)) * 255);
};

/**
 * Parses a `#RRGGBB` hex string into 8-bit sRGB channels `[0..255]`.
 *
 * @param hex - Hex color string with or without a leading `#`.
 * @returns 8-bit RGB triplet.
 */
export function hexARgb(hex: string): Rgb {
  const n = Number.parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Converts a `#RRGGBB` hex color to linear-space `[0..1]` components for glTF `baseColorFactor`.
 *
 * @param hex - Hex color string.
 * @returns Linear RGB triplet.
 */
export function hexALineal(hex: string): Rgb {
  const [r, g, b] = hexARgb(hex);
  return [aLineal(r), aLineal(g), aLineal(b)];
}

/**
 * Tints a grayscale RGB texture by a target hex color in linear space so the finish tone
 * is baked directly into the texture image.
 *
 * @remarks
 * Baking the tint allows `baseColorFactor` to remain white, which avoids iOS Quick Look
 * ignoring multiplied color factors while still honoring variant texture swaps.
 *
 * @param gris - Raw grayscale RGB pixel buffer.
 * @param tono - Target `#RRGGBB` tint color.
 * @returns Tinted raw RGB pixel buffer.
 */
export function tenir(gris: Uint8Array, tono: string): Uint8Array {
  const t = hexALineal(tono);
  const tabla = [0, 1, 2].map((c) => Uint8Array.from({ length: 256 }, (_, v) => aSrgb(aLineal(v) * t[c])));
  const salida = new Uint8Array(gris.length);
  for (let k = 0; k < gris.length; k++) salida[k] = tabla[k % 3][gris[k]];
  return salida;
}

/* ---------- Texturas de los materiales ---------- */

/** Side length in pixels of the seamless procedural wood grain texture. */
export const LADO_VETA = 512;

/**
 * Generates a seamlessly tileable untinted light wood grain RGB buffer.
 *
 * @returns Raw RGB pixel buffer of size `LADO_VETA × LADO_VETA`.
 */
export function veta(): Uint8Array {
  return pintar(LADO_VETA, LADO_VETA, (u, v) => {
    const curva = ruido(u * 4, v * 2, 4, 2) * 0.09;
    const ancha = ruido((u + curva) * 14, v * 2, 14, 2);
    const fina = ruido((u + curva * 0.4) * 120, v * 5, 120, 5);
    const poro = ruido(u * 230, v * 16, 230, 16);
    const l = Math.min(1, 0.62 + ancha * 0.3 + fina * 0.16 - (poro > 0.8 ? 0.2 : 0)) * 255;
    return [l, l * 0.97, l * 0.93];
  });
}

/** Side length in pixels of the seamless pine grain texture. */
export const LADO_PINO = 1024;

/**
 * Generates a seamlessly tileable untinted pine grain: wide growth rings with a sharp dark
 * latewood edge, cathedral arches, and a few knots the rings flow around.
 *
 * @returns Raw RGB pixel buffer of size `LADO_PINO × LADO_PINO`.
 */
export function vetaPino(): Uint8Array {
  // Posición (u, v), radio y fuerza de cada nudo
  const nudos = [
    [0.18, 0.27, 0.011, 1],
    [0.61, 0.71, 0.014, 1],
    [0.84, 0.12, 0.008, 0.8],
  ];
  // Distancia más corta dando la vuelta al borde: así el nudo no se corta en la repetición
  const vuelta = (d: number) => d - Math.round(d);
  return pintar(LADO_PINO, LADO_PINO, (u, v) => {
    let desvio = 0;
    let nudo = 0;
    for (const [nu, nv, radio, fuerza] of nudos) {
      const du = vuelta(u - nu) / radio;
      const dv = vuelta(v - nv) / (radio * 0.75);
      const d2 = du * du + dv * dv;
      // Los anillos se abren a los costados del nudo
      desvio += (fuerza * 0.9 * du) / (1 + d2 * 0.12) / 3;
      nudo = Math.max(nudo, fuerza * Math.exp(-d2 * 0.9));
    }
    // Pocas ondas a lo ancho y largas a lo largo: la veta corre casi derecha y se abre en arcos suaves
    const onda = ruido(u * 3, v * 2, 3, 2) * 2.6 + ruido(u * 11 + 3, v, 11, 1) * 1.5;
    const fibra = ruido(u * 260, v * 7, 260, 7);
    const hebra = ruido(u * 90 + 4, v * 5, 90, 5);
    // Las fibras deshilachan el borde de cada anillo, que si no parece dibujado
    const anillo = u * 24 + onda - desvio + hebra * 0.35 + fibra * 0.2;
    const fase = anillo - Math.floor(anillo);
    // Madera temprana clara que se oscurece hasta el borde neto de la tardía
    const tardia = fase < 0.85 ? (fase / 0.85) ** 2.5 : (1 - fase) / 0.15;
    // El contraste cambia por zonas: hay tablas muy marcadas y otras casi lisas
    const zona = ruido(u * 3 + 11, v * 2 + 5, 3, 2);
    const contraste = 0.05 + 0.33 * zona * zona;
    const nube = ruido(u * 5 + 2, v * 4 + 7, 5, 4) * 0.7 + ruido(u * 14, v * 7, 14, 7) * 0.3;
    const poro = ruido(u * 420, v * 22, 420, 22);
    let l = 0.84 + nube * 0.22 - tardia * contraste - fibra * 0.1 - hebra * 0.06 - (poro > 0.82 ? 0.06 : 0);
    l *= 1 - nudo * 0.55;
    l = Math.min(1, Math.max(0, l)) * 255;
    // Lo oscuro tira a rojizo, como el pino teñido
    const k = 1 - l / 255;
    return [l, l * (1 - k * 0.1), l * (1 - k * 0.2)];
  });
}

/** Side length in pixels of the seamless plywood texture. */
export const LADO_TERCIADO = 512;

/**
 * Generates a seamlessly tileable untinted plywood face: soft, wide, low-contrast waves.
 *
 * @returns Raw RGB pixel buffer of size `LADO_TERCIADO × LADO_TERCIADO`.
 */
export function terciado(): Uint8Array {
  return pintar(LADO_TERCIADO, LADO_TERCIADO, (u, v) => {
    const onda = ruido(u * 3, v * 2, 3, 2) * 2.4 + ruido(u * 8, v * 3, 8, 3) * 0.6;
    const fibra = ruido(u * 150, v * 5, 150, 5);
    const banda = u * 6 + onda + fibra * 0.4;
    const fase = banda - Math.floor(banda);
    const suave = fase < 0.6 ? fase / 0.6 : (1 - fase) / 0.4;
    const nube = ruido(u * 4 + 9, v * 2, 4, 2);
    const l = (0.93 + nube * 0.07 - suave * suave * 0.045 - fibra * 0.05) * 255;
    return [l, l * 0.98, l * 0.95];
  });
}

/** Pixel dimensions of the procedural granite countertop texture. */
export const GRANITO = { ancho: 1024, alto: 512 } as const;

/**
 * Generates a dark speckled granite texture with subtle mineral veins for the countertop.
 *
 * @returns Raw RGB pixel buffer of size `GRANITO.ancho × GRANITO.alto`.
 */
export function granito(): Uint8Array {
  return pintar(GRANITO.ancho, GRANITO.alto, (u, v) => {
    const x = u * 30;
    const y = v * 12;
    const flujo = ruido(x * 0.16 + ruido(x * 0.3, y * 0.3) * 1.6, y * 0.4 + 3);
    const nube = ruido(x * 0.5 + 9, y * 0.7) * 0.6 + ruido(x * 1.6, y * 1.8) * 0.4;
    const s1 = ruido(x * 7, y * 7);
    const s2 = ruido(x * 16 + 5, y * 16);
    const s3 = ruido(x * 3.2 + 40, y * 3.2);
    let c: Rgb = [20, 19, 21];
    const mota = s1 * 0.5 + s2 * 0.5 + (nube - 0.5) * 0.55;
    if (mota > 0.56) {
      const k = Math.min(1, (mota - 0.56) * 6);
      c = [20 + k * 92, 19 + k * 88, 21 + k * 88];
    }
    const vena = flujo * 0.6 + nube * 0.45 + (u - 0.5) * 0.2;
    if (vena > 0.66 && s1 * 0.6 + s3 * 0.55 > 0.52) {
      const k = Math.min(1, (vena - 0.66) * 7);
      c = [c[0] + (226 - c[0]) * k, c[1] + (190 - c[1]) * k, c[2] + (170 - c[2]) * k];
    }
    if (s2 > 0.84) c = [10, 10, 12];
    return c;
  });
}

/** Side length in pixels of the wavy glass normal map texture. */
export const LADO_ONDA = 256;

/**
 * Generates an OpenGL-convention tangent-space normal map simulating wavy cathedral glass.
 *
 * @param fuerza - Slope amplification factor controlling wave steepness.
 * @returns Raw RGB normal map buffer of size `LADO_ONDA × LADO_ONDA`.
 */
export function ondasNormal(fuerza = 2.5): Uint8Array {
  const n = LADO_ONDA;
  const alto = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = x / n;
      const v = y / n;
      alto[y * n + x] =
        ruido(u * 10 + ruido(u * 5, v * 8, 5, 8) * 2, v * 34, 10, 34) * 0.7 + ruido(u * 22, v * 50, 22, 50) * 0.3;
    }
  }
  const h = (x: number, y: number) => alto[((y + n) % n) * n + ((x + n) % n)];
  const salida = new Uint8Array(n * n * 3);
  for (let y = 0, k = 0; y < n; y++) {
    for (let x = 0; x < n; x++, k += 3) {
      // Convención OpenGL (verde hacia arriba en la imagen), que es la de glTF
      const dx = (h(x + 1, y) - h(x - 1, y)) * fuerza;
      const dy = (h(x, y - 1) - h(x, y + 1)) * fuerza;
      const largo = Math.hypot(dx, dy, 1);
      salida[k] = Math.round((-dx / largo) * 127.5 + 127.5);
      salida[k + 1] = Math.round((-dy / largo) * 127.5 + 127.5);
      salida[k + 2] = Math.round((1 / largo) * 127.5 + 127.5);
    }
  }
  return salida;
}
