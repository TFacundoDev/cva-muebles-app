/** A real piece from the workshop. */
export interface CatalogProduct {
  /** Product slug. Also names its photo folder and its `.glb`. */
  slug: string;
  name: string;
  category: (typeof CATEGORIES)[number];
  /** Estimated from the photos, in centimeters. Replace with real measures when known. */
  size: [width: number, depth: number, height: number];
  description: string;
  /** Anything visible besides wood, such as granite or glass. */
  extras?: string;
  /** Whether the photos show a plywood back panel. */
  plywoodBack?: boolean;
  featured?: boolean;
}

/** Store categories in display order. The home page shows the first three. */
export const CATEGORIES = ['Dormitorio', 'Comedor', 'Living', 'Cocina', 'Comercio'] as const;

/** Main wood of every piece. Other woods are used in some parts, so never claim it is the only one. */
export const MAIN_WOOD = 'Eucalipto';

/** Closes every description: the measures are estimates, and every piece can be made to size. */
export const MEASURES_NOTE =
  'Medidas aproximadas. Lo hacemos a medida: decinos qué tamaño necesitás y lo adaptamos a tu espacio.';

/**
 * Describes what a piece is made of without overstating it.
 *
 * @param product - Catalog entry.
 * @returns Text for the product's materials field.
 */
export function materialsOf({ extras, plywoodBack }: CatalogProduct): string {
  return ['Principalmente eucalipto', plywoodBack && 'fondo de terciado', extras].filter(Boolean).join('; ');
}

/** Furniture made by the workshop. Names and descriptions only state what the photos show. */
export const PRODUCTS: CatalogProduct[] = [
  {
    slug: 'modular-tv',
    name: 'Modular para TV',
    category: 'Living',
    size: [200, 45, 205],
    featured: true,
    description:
      'Modular de pared completa con espacio central para el televisor. Tiene puertas arriba, a los costados y abajo, dos cajones y un estante abierto para equipos. Las molduras curvas le dan un estilo de campo.',
  },
  {
    slug: 'mueble-auxiliar',
    name: 'Mueble auxiliar con cajón',
    category: 'Cocina',
    size: [75, 42, 85],
    description:
      'Mueble compacto con un cajón ancho y dos puertas con arco. Adentro tiene un estante. Sirve para la cocina, el comedor o un pasillo.',
    extras: 'manijas de metal',
  },
  {
    slug: 'tocador-colgante',
    name: 'Tocador colgante con espejos',
    category: 'Dormitorio',
    size: [120, 40, 125],
    description:
      'Tocador que va fijado a la pared, con tres espejos y luces en la parte de arriba. Tiene cajones chicos sobre la tapa y tres cajones debajo.',
    extras: 'espejos',
  },
  {
    slug: 'comoda-5-cajones',
    name: 'Cómoda de 5 cajones',
    category: 'Dormitorio',
    size: [120, 45, 105],
    description: 'Cómoda con cinco cajones de un lado y, del otro, dos puertas con arco y un estante abierto.',
  },
  {
    slug: 'juego-comedor-4-sillas',
    name: 'Juego de comedor con 4 sillas',
    category: 'Comedor',
    size: [120, 80, 76],
    featured: true,
    description:
      'Mesa rectangular de patas rectas con cuatro sillas de respaldo curvo y asiento de tablas. Las medidas son las de la mesa.',
  },
  {
    slug: 'juego-comedor-claro',
    name: 'Juego de comedor claro con 4 sillas',
    category: 'Comedor',
    size: [110, 70, 76],
    description:
      'Mesa rectangular con cuatro sillas de respaldo recortado, en un tono claro. Las medidas son las de la mesa.',
  },
  {
    slug: 'bajo-mesada',
    name: 'Bajo mesada con granito',
    category: 'Cocina',
    size: [150, 56, 90],
    featured: true,
    description:
      'Bajo mesada con tapa de granito, un cajón ancho, dos puertas con arco y una puerta alta de vidrio texturado.',
    extras: 'mesada de granito y puerta con vidrio',
  },
  {
    slug: 'ropero-2-puertas-tablas',
    name: 'Ropero de 2 puertas y 4 cajones',
    category: 'Dormitorio',
    size: [95, 50, 190],
    description:
      'Ropero con puertas de tablas verticales. Adentro tiene un lado para colgar ropa y otro con estantes. Abajo lleva cuatro cajones: dos chicos y dos anchos.',
    plywoodBack: true,
  },
  {
    slug: 'escritorio-con-torres',
    name: 'Escritorio con torres de estantes',
    category: 'Living',
    size: [190, 50, 160],
    description:
      'Escritorio entre dos torres de estantes abiertos, cada una con una puertita arriba. Lo une un estante superior que va de lado a lado.',
  },
  {
    slug: 'mesa-bar-con-banquetas',
    name: 'Mesa alta con 2 banquetas',
    category: 'Comedor',
    size: [60, 50, 100],
    description:
      'Mesa alta de una sola pata con base en cruz y dos banquetas haciendo juego. Las medidas son las de la mesa.',
  },
  {
    slug: 'ropero-3-puertas-tablas',
    name: 'Ropero de 3 puertas y 2 cajones',
    category: 'Dormitorio',
    size: [140, 55, 195],
    description:
      'Ropero con puertas de tablas horizontales. Tiene un lado con estantes, otro para colgar ropa, dos cajones anchos y una puertita abajo.',
  },
  {
    slug: 'cama-con-cajones',
    name: 'Cama con cajones',
    category: 'Dormitorio',
    size: [155, 205, 110],
    featured: true,
    description:
      'Cama con cabecera y piecera de cruces caladas y parrilla de tablas. Tiene tres cajones al costado para guardar ropa de cama.',
  },
  {
    slug: 'exhibidor-con-mesita',
    name: 'Exhibidor para comercio con mesita',
    category: 'Comercio',
    size: [170, 45, 180],
    description:
      'Exhibidor con dos estantes inclinados, compartimentos con frente translúcido, estantes abiertos y una mesita lateral. En las fotos se usa en una panadería.',
    extras: 'frentes translúcidos',
    plywoodBack: true,
  },
  {
    slug: 'exhibidor-3-cubiculos',
    name: 'Exhibidor para comercio con 3 divisiones',
    category: 'Comercio',
    size: [150, 45, 170],
    description:
      'Exhibidor con dos estantes inclinados, tres divisiones al medio y un estante ancho abajo. Pensado para mostrar productos en un local.',
    plywoodBack: true,
  },
  {
    slug: 'vitrina-2-puertas',
    name: 'Vitrina de 2 puertas',
    category: 'Living',
    size: [90, 40, 200],
    description: 'Vitrina alta con dos puertas de vidrio, estantes a la vista y un cajón grande en la base.',
    extras: 'puertas con vidrio',
  },
  {
    slug: 'vajillero',
    name: 'Vajillero con copero',
    category: 'Comedor',
    size: [155, 45, 210],
    featured: true,
    description:
      'Vajillero de dos cuerpos. Arriba tiene ocho puertas con marco y un copero para colgar copas; abajo, tres cajones y cuatro puertas.',
  },
  {
    slug: 'ropero-2-puertas-tableros',
    name: 'Ropero clásico de 2 puertas',
    category: 'Dormitorio',
    size: [100, 50, 190],
    description:
      'Ropero con puertas de tableros. Adentro tiene un lado libre para colgar ropa y otro con estantes. Abajo lleva cuatro cajones: dos chicos y dos anchos.',
    plywoodBack: true,
  },
  {
    slug: 'escritorio-4-cajones',
    name: 'Escritorio de 4 cajones',
    category: 'Living',
    size: [130, 70, 76],
    description: 'Escritorio de tapa amplia con un cajón ancho al frente y tres cajones al costado.',
  },
  {
    slug: 'ropero-3-puertas-nicho',
    name: 'Ropero de 3 puertas con estante abierto',
    category: 'Dormitorio',
    size: [140, 52, 190],
    description:
      'Ropero de tres puertas con estantes y un lado para colgar ropa. Abajo tiene tres cajones y un hueco abierto para calzado o canastos.',
    extras: 'manijas de metal',
    plywoodBack: true,
  },
  {
    slug: 'ropero-3-puertas-puertita',
    name: 'Ropero de 3 puertas y 3 cajones',
    category: 'Dormitorio',
    size: [140, 52, 190],
    description:
      'Ropero de tres puertas con estantes y un lado para colgar ropa. Abajo tiene tres cajones y una puerta chica.',
    extras: 'manijas de metal',
    plywoodBack: true,
  },
  {
    slug: 'ropero-puertas-corredizas',
    name: 'Ropero de puertas corredizas',
    category: 'Dormitorio',
    size: [135, 55, 190],
    description:
      'Ropero de dos puertas corredizas, ideal para espacios donde una puerta común no abre. Tiene estantes, tres cajones interiores y un estante abierto abajo.',
    plywoodBack: true,
  },
  {
    slug: 'esquinero-vinoteca',
    name: 'Esquinero vinoteca',
    category: 'Comedor',
    size: [85, 45, 205],
    description:
      'Mueble con un lateral en ángulo para ubicar en una esquina. Tiene lugar para botellas y copas, estantes abiertos y dos puertas abajo.',
  },
];
