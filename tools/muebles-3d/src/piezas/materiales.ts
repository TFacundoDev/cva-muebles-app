import type { ClaveMaterial } from '../modelo.js';
import {
  aJpeg,
  GRANITO,
  granito,
  hexALineal,
  type Imagen,
  LADO_ONDA,
  LADO_VETA,
  ondasNormal,
  tenir,
  veta,
} from './texturas.js';

/** Available wood finish tones exported as `KHR_materials_variants` options in `.glb` files. */
export const TONOS = [
  { nombre: 'cerezo', color: '#6b2a1b' },
  { nombre: 'nogal', color: '#4d3122' },
  { nombre: 'roble', color: '#b08457' },
] as const;

/**
 * El interior es siempre el mismo, sin importar el tono: en los muebles reales suele ser
 * otra madera, y así se ahorran dos texturas y dos materiales.
 */
const COLOR_INTERIOR = '#8a5a3a';

/** Material specification consumed by the glTF exporter when creating PBR materials and textures. */
export interface DefMaterial {
  /** Unique material name within the document so the API preserves distinct entries. */
  nombre: string;
  /** Wood tone variant name associated with this material, when applicable. */
  variante?: string;
  /** Pre-tinted albedo texture; when set, `baseColorFactor` stays white. */
  textura?: Imagen;
  normal?: Imagen;
  /** Linear RGBA base color factor used when no albedo texture is provided. */
  color?: [number, number, number, number];
  metal: number;
  rugosidad: number;
  transparente?: boolean;
  dobleCara?: boolean;
  /** Whether meshes using this material require UV texture coordinates. */
  usaUV: boolean;
}

/** Material catalog mapping each {@link ClaveMaterial} slot to its material definitions. */
export type Catalogo = Record<ClaveMaterial, DefMaterial[]>;

/**
 * Generates procedural textures and builds the complete material catalog.
 *
 * @returns Populated {@link Catalogo} ready for glTF export.
 */
export async function crearCatalogo(): Promise<Catalogo> {
  const gris = veta();
  const madera = await Promise.all(
    TONOS.map(
      async (t): Promise<DefMaterial> => ({
        nombre: `madera-${t.nombre}`,
        variante: t.nombre,
        textura: await aJpeg(tenir(gris, t.color), LADO_VETA, LADO_VETA),
        metal: 0,
        rugosidad: 0.42,
        usaUV: true,
      }),
    ),
  );
  const [r, g, b] = hexALineal('#20120d');
  return {
    madera,
    interior: [
      {
        nombre: 'interior',
        textura: await aJpeg(tenir(gris, COLOR_INTERIOR), LADO_VETA, LADO_VETA, 80),
        metal: 0,
        rugosidad: 0.8,
        usaUV: true,
      },
    ],
    granito: [
      {
        nombre: 'granito',
        textura: await aJpeg(granito(), GRANITO.ancho, GRANITO.alto),
        metal: 0,
        rugosidad: 0.22,
        usaUV: true,
      },
    ],
    vidrio: [
      {
        nombre: 'vidrio',
        // Las ondas como normal map cuestan unos pocos KB y le dan vida al vidrio
        normal: await aJpeg(ondasNormal(), LADO_ONDA, LADO_ONDA, 90),
        color: [r, g, b, 0.7],
        metal: 0,
        rugosidad: 0.16,
        transparente: true,
        dobleCara: true,
        usaUV: true,
      },
    ],
    metal: [{ nombre: 'metal', color: [...hexALineal('#c9c2b4'), 1], metal: 1, rugosidad: 0.3, usaUV: false }],
  };
}
