import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import {
  CACHE_TAGS,
  type CategoryDto,
  DEFAULT_SETTINGS,
  type GalleryPostDto,
  type Paginated,
  type ProductDetailDto,
  type ProductFacetsDto,
  type ProductSummaryDto,
  type StoreSettings,
} from '@cva/shared';
import { REVALIDATE_SECRET, STUB_API_PORT, STUB_API_URL, WEB_URL } from './env';

// API de mentira para lo que lee el servidor de Next (ajustes, catálogo, ficha).
// Esas lecturas no pasan por el navegador, así que page.route() no las puede
// interceptar. Lo que pide el navegador lo sigue simulando cada prueba.

const SETTINGS: StoreSettings = { ...DEFAULT_SETTINGS, whatsappNumber: '5493794123456' };

const PRODUCT: ProductDetailDto = {
  id: 'prod-mesa-roble',
  name: 'Mesa Roble Macizo',
  slug: 'mesa-roble-macizo',
  category: { id: 'cat-mesas', name: 'Mesas', slug: 'mesas' },
  price: 450000,
  coverUrl: null,
  has3d: false,
  woods: ['Roble'],
  featured: true,
  status: 'published',
  description: '',
  widthCm: null,
  depthCm: null,
  heightCm: null,
  materials: '',
  images: [],
  model: null,
};

const PHOTO_COLORS = ['8a5a33', 'c08a3e', '5f7a5a'];
const WITH_PHOTOS: ProductDetailDto = {
  ...PRODUCT,
  id: 'prod-fotos',
  name: 'Prueba fotos',
  slug: 'prueba-fotos',
  images: PHOTO_COLORS.map((color, sortOrder) => ({
    id: `foto-${sortOrder}`,
    url: `data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="400" height="300"%3E%3Crect width="400" height="300" fill="%23${color}"/%3E%3C/svg%3E`,
    sortOrder,
  })),
};

// Fichas con modelo 3D: una con puerta y cajón, otra sin ningún movimiento.
const MODELS = ['mueble', 'sin-movimiento'];
const WITH_MODEL: ProductDetailDto[] = MODELS.map((name) => ({
  ...PRODUCT,
  id: `prod-${name}`,
  name: `Prueba ${name}`,
  slug: `prueba-${name}`,
  has3d: true,
  model: { glbUrl: `${STUB_API_URL}/modelos/${name}.glb`, posterUrl: null, sizeBytes: null },
}));
const FILES = new Map(
  MODELS.map((name) => [`/modelos/${name}.glb`, readFileSync(`${__dirname}/fixtures/${name}.glb`)]),
);

const NO_CATEGORIES: CategoryDto[] = [];
const NO_FACETS: ProductFacetsDto = { woods: [] };
const EMPTY_PAGE: Paginated<ProductSummaryDto | GalleryPostDto> = { items: [], total: 0, page: 1, pageSize: 24 };

const RESPONSES = new Map<string, unknown>([
  ['/settings/public', SETTINGS],
  ['/categories', NO_CATEGORIES],
  ['/products', EMPTY_PAGE],
  ['/products/facets', NO_FACETS],
  [`/products/${PRODUCT.slug}`, PRODUCT],
  [`/products/${WITH_PHOTOS.slug}`, WITH_PHOTOS],
  ...WITH_MODEL.map((product): [string, unknown] => [`/products/${product.slug}`, product]),
  ['/gallery', EMPTY_PAGE],
]);

/**
 * El build puede haberse hecho sin API (en CI es así) y /mi-cuenta queda
 * prearmada sin el número de WhatsApp. Se vence la caché y se espera a que la
 * página salga con los datos de acá.
 */
async function refreshPages(): Promise<void> {
  const response = await fetch(`${WEB_URL}/api/revalidate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-revalidate-secret': REVALIDATE_SECRET },
    body: JSON.stringify({ tags: Object.values(CACHE_TAGS) }),
  });
  if (!response.ok) {
    throw new Error(
      `/api/revalidate respondió ${response.status}. ¿Quedó otra web levantada en ${WEB_URL}? Cerrala: las pruebas levantan la suya.`,
    );
  }
  for (let attempt = 0; attempt < 20; attempt++) {
    const html = await (await fetch(`${WEB_URL}/mi-cuenta`)).text();
    if (html.includes(SETTINGS.whatsappNumber)) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('La web no tomó los ajustes de la API de prueba.');
}

export default async function globalSetup(): Promise<() => Promise<void>> {
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://stub');
    // El modelo lo baja el navegador desde otro origen: necesita CORS.
    const file = FILES.get(pathname);
    if (file) {
      response.writeHead(200, { 'Content-Type': 'model/gltf-binary', 'Access-Control-Allow-Origin': '*' });
      response.end(file);
      return;
    }
    const body = RESPONSES.get(pathname);
    response.writeHead(body === undefined ? 404 : 200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(body ?? { statusCode: 404, message: `Sin respuesta de prueba: ${pathname}` }));
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(STUB_API_PORT, '127.0.0.1', resolve);
  });
  const close = async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  };

  try {
    await refreshPages();
  } catch (error) {
    await close();
    throw error;
  }
  return close;
}
