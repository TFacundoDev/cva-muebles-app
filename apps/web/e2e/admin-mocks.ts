import type {
  CategoryDto,
  GalleryAdminDto,
  GalleryStatus,
  ProductAdminDto,
  ProductAdminSummaryDto,
  StoreSettings,
  UserAdminDto,
  UserDetailDto,
} from '@cva/shared';
import { expect, type Page } from '@playwright/test';
import { API_ORIGIN, fulfillJson, mockApi, seedDevSession } from './mock-api';

// API de mentira para el panel. Guarda estado, anota cada escritura y cualquier
// pedido que no esté previsto, así una prueba no puede escribir sin querer.

const PHOTO = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="4" height="4"/%3E';
const DATE = '2026-01-15T12:00:00.000Z';

const MESAS: CategoryDto = { id: 'cat-mesas', name: 'Mesas', slug: 'mesas', sortOrder: 0 };
const SILLAS: CategoryDto = { id: 'cat-sillas', name: 'Sillas', slug: 'sillas', sortOrder: 1 };
const ESTANTES: CategoryDto = { id: 'cat-estantes', name: 'Estantes', slug: 'estantes', sortOrder: 2 };

function product(
  id: string,
  name: string,
  category: CategoryDto,
  status: ProductAdminSummaryDto['status'],
): ProductAdminSummaryDto {
  return {
    id,
    name,
    slug: id,
    category: { id: category.id, name: category.name, slug: category.slug },
    price: 450000,
    coverUrl: null,
    has3d: false,
    woods: ['Roble'],
    featured: false,
    status,
    modelStatus: null,
    updatedAt: DATE,
  };
}

const PRODUCTS = [
  product('prod-mesa-roble', 'Mesa Roble Macizo', MESAS, 'published'),
  product('prod-mesa-luz', 'Mesa de luz', MESAS, 'draft'),
  product('prod-silla', 'Silla Algarrobo', SILLAS, 'published'),
];

function detail(summary: ProductAdminSummaryDto): ProductAdminDto {
  const { modelStatus: _, ...rest } = summary;
  return {
    ...rest,
    description: 'Hecha a mano.',
    widthCm: 120,
    depthCm: 80,
    heightCm: 75,
    materials: 'Roble macizo',
    images: [],
    model: null,
    modelAdmin: null,
    createdAt: DATE,
  };
}

function photo(id: string, authorName: string, productName: string): GalleryAdminDto {
  return {
    id,
    imageUrl: PHOTO,
    caption: 'Quedó muy bien en el comedor.',
    authorName,
    authorAvatarUrl: null,
    authorEmail: `${id}@example.com`,
    product: { id: `p-${id}`, name: productName, slug: id, categorySlug: 'mesas' },
    createdAt: DATE,
    status: 'pending',
    moderatedAt: null,
  };
}

export const MOCK_SETTINGS: StoreSettings = {
  storeName: 'CVA Muebles',
  tagline: 'Carpintería · Corrientes',
  whatsappNumber: '5493794000000',
  whatsappMessage: 'Hola, me interesa {producto} ({link}). ¿Está disponible?',
  address: 'Av. 3 de Abril 1200',
  city: 'Corrientes Capital',
  hours: 'Lunes a sábado de 9 a 13 y de 17 a 21',
  mapEmbedUrl: '',
  mapLink: '',
  aboutTitle: 'Madera trabajada con tiempo',
  aboutText: 'Historia del taller.',
};

const USERS: UserAdminDto[] = [
  {
    id: 'user-lucia',
    email: 'lucia.fernandez.del.litoral.correntino@example.com',
    displayName: 'Lucía Fernández',
    avatarUrl: null,
    role: 'customer',
    createdAt: '2026-03-15T12:00:00.000Z',
    galleryPosts: 3,
  },
  {
    id: 'user-owner',
    email: 'dueno@example.com',
    displayName: 'Carlos Dueño',
    avatarUrl: null,
    role: 'owner',
    createdAt: '2025-01-15T12:00:00.000Z',
    galleryPosts: 0,
  },
];

const LOGO_KEY = 'logo/nuevo.png';
const NEW_PRODUCT = '/admin/products/prod-nuevo';

function userDetail(user: UserAdminDto): UserDetailDto {
  const { authorEmail: _, moderatedAt: __, ...mine } = photo('lucia', user.displayName, 'Mesa Roble Macizo');
  return {
    ...user,
    photos: user.galleryPosts > 0 ? [mine] : [],
    favorites: user.galleryPosts > 0 ? [PRODUCTS[0]] : [],
  };
}

export interface ApiWrite {
  method: string;
  path: string;
  body: unknown;
}

/** Deja la sesión del dueño abierta y responde todo lo que pide el panel. */
export async function mockAdminApi(page: Page) {
  const state = {
    categories: [MESAS, SILLAS, ESTANTES].map((category) => ({ ...category })),
    photos: [photo('ana', 'Ana', 'Mesa Roble Macizo'), photo('beto', 'Beto', 'Silla Algarrobo')],
    settings: { ...MOCK_SETTINGS },
    users: USERS.map((user) => ({ ...user })),
    newProduct: null as ProductAdminDto | null,
  };
  const writes: ApiWrite[] = [];
  const unexpected: string[] = [];

  await seedDevSession(page);

  const page1 = <T>(items: T[]) => ({ items, total: items.length, page: 1, pageSize: 100 });

  function read(url: URL): unknown {
    const path = url.pathname;
    if (path === '/me') {
      return {
        id: 'user-owner',
        email: 'dueno@example.com',
        displayName: 'Carlos Dueño',
        role: 'owner',
        avatarUrl: null,
      };
    }
    if (path === '/me/favorites') return { productIds: [], items: [] };
    if (path === '/admin/products') return page1(PRODUCTS);
    const found = PRODUCTS.find((item) => path === `/admin/products/${item.id}`);
    if (found) return detail(found);
    if (state.newProduct && path === NEW_PRODUCT) return state.newProduct;
    if (state.newProduct?.modelAdmin && path === `${NEW_PRODUCT}/model`) return state.newProduct.modelAdmin;
    if (path === '/categories') return [...state.categories].sort((a, b) => a.sortOrder - b.sortOrder);
    if (path === '/admin/gallery/counts') {
      const count = (status: GalleryStatus) => state.photos.filter((item) => item.status === status).length;
      return {
        pending: count('pending'),
        approved: count('approved'),
        rejected: count('rejected'),
        hidden: count('hidden'),
      };
    }
    if (path === '/admin/gallery') {
      return page1(state.photos.filter((item) => item.status === url.searchParams.get('status')));
    }
    if (path === '/settings/public') return state.settings;
    if (path === '/admin/users') return state.users;
    const user = state.users.find((item) => path === `/admin/users/${item.id}`);
    if (user) return userDetail(user);
    return undefined;
  }

  function write(method: string, path: string, body: unknown): unknown {
    const user = state.users.find((item) => path === `/admin/users/${item.id}`);
    if (user && method === 'PATCH') return userDetail(Object.assign(user, body));
    if (user && method === 'DELETE') {
      state.users = state.users.filter((item) => item !== user);
      return null;
    }
    if (method === 'POST' && path === '/admin/products') {
      const { name } = body as { name: string };
      state.newProduct = detail(product('prod-nuevo', name, MESAS, 'draft'));
      return state.newProduct;
    }
    if (method === 'POST' && (path === `${NEW_PRODUCT}/images/upload-url` || path === `${NEW_PRODUCT}/model/upload-url`)) {
      return { key: 'temporal', uploadUrl: `${API_ORIGIN}/subida`, method: 'PUT', headers: {} };
    }
    if (method === 'POST' && state.newProduct && path === `${NEW_PRODUCT}/images`) {
      const { images } = state.newProduct;
      const added = { id: `foto-${images.length + 1}`, url: PHOTO, sortOrder: images.length };
      images.push(added);
      return added;
    }
    if (method === 'POST' && state.newProduct && path === `${NEW_PRODUCT}/model`) {
      state.newProduct.modelAdmin = {
        source: 'upload',
        status: 'error',
        glbUrl: null,
        posterUrl: null,
        sizeBytes: null,
        error: 'El archivo está dañado.',
        warning: null,
        updatedAt: DATE,
      };
      return state.newProduct.modelAdmin;
    }
    if (method === 'POST' && path === '/admin/settings/logo/upload-url') {
      return { key: LOGO_KEY, uploadUrl: `${API_ORIGIN}/subida`, method: 'PUT', headers: {} };
    }
    if (method === 'PUT' && path === '/subida') return null;
    if (method === 'POST' && path === '/admin/settings/logo') return { ...state.settings, logoUrl: PHOTO };
    if (method !== 'PATCH') return undefined;
    const category = state.categories.find((item) => path === `/admin/categories/${item.id}`);
    if (category) return Object.assign(category, body);
    const post = state.photos.find((item) => path === `/admin/gallery/${item.id}`);
    if (post) return Object.assign(post, body);
    if (path === '/admin/settings') return Object.assign(state.settings, body);
    return undefined;
  }

  // Los mapas de Google no se cargan en las pruebas.
  await page.route('https://www.google.com/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Mapa</title>' }),
  );

  await mockApi(page, async (route, request, url) => {
    const method = request.method();
    let response: unknown;
    if (method === 'GET') {
      response = read(url);
    } else {
      // Un archivo subido no es JSON.
      const isUpload = method === 'PUT' && url.pathname === '/subida';
      const body: unknown = !isUpload && request.postData() ? request.postDataJSON() : null;
      writes.push({ method, path: url.pathname, body });
      response = write(method, url.pathname, body);
    }

    if (response === undefined) {
      unexpected.push(`${method} ${url.pathname}`);
      return false;
    }
    await fulfillJson(route, response);
    return true;
  });

  return {
    writes,
    /** Falla si hubo pedidos sin respuesta prevista o escrituras distintas de las esperadas. */
    verify(expected: ApiWrite[] = []) {
      const byPath = (a: ApiWrite, b: ApiWrite) => a.path.localeCompare(b.path);
      expect(unexpected).toEqual([]);
      expect([...writes].sort(byPath)).toEqual([...expected].sort(byPath));
    },
  };
}
