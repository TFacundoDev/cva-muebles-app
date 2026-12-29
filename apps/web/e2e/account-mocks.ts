import type { Page } from '@playwright/test';
import { fulfillJson, fulfillNoContent, mockApi } from './mock-api';

// Fake API for the customer account page.

// Tiny 1x1 transparent PNG so next/image renders offline without hitting /_next/image.
const INLINE_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

const MOCK_CATEGORY = {
  id: 'cat-mesas',
  name: 'Mesas',
  slug: 'mesas',
  sortOrder: 1,
};

export const MOCK_FAVORITE_PRODUCT = {
  id: 'prod-mesa-roble',
  name: 'Mesa Roble Macizo',
  slug: 'mesa-roble-macizo',
  category: {
    id: MOCK_CATEGORY.id,
    name: MOCK_CATEGORY.name,
    slug: MOCK_CATEGORY.slug,
  },
  price: 450000,
  coverUrl: null,
  has3d: true,
  woods: ['Roble'],
  featured: true,
  status: 'published' as const,
};

const MOCK_MY_GALLERY = [
  {
    id: 'gal-1',
    imageUrl: INLINE_PNG,
    caption: 'Quedó increíble en el comedor',
    status: 'pending' as const,
    createdAt: '2026-02-10T12:00:00.000Z',
    product: {
      id: MOCK_FAVORITE_PRODUCT.id,
      name: MOCK_FAVORITE_PRODUCT.name,
      slug: MOCK_FAVORITE_PRODUCT.slug,
      categorySlug: MOCK_CATEGORY.slug,
    },
  },
  {
    id: 'gal-2',
    imageUrl: INLINE_PNG,
    caption: 'Aprobada para la galería',
    status: 'approved' as const,
    createdAt: '2026-02-05T12:00:00.000Z',
    product: {
      id: MOCK_FAVORITE_PRODUCT.id,
      name: MOCK_FAVORITE_PRODUCT.name,
      slug: MOCK_FAVORITE_PRODUCT.slug,
      categorySlug: MOCK_CATEGORY.slug,
    },
  },
  {
    id: 'gal-3',
    imageUrl: INLINE_PNG,
    caption: 'Oculta temporalmente',
    status: 'hidden' as const,
    createdAt: '2026-01-20T12:00:00.000Z',
    product: {
      id: MOCK_FAVORITE_PRODUCT.id,
      name: MOCK_FAVORITE_PRODUCT.name,
      slug: MOCK_FAVORITE_PRODUCT.slug,
      categorySlug: MOCK_CATEGORY.slug,
    },
  },
];

export async function mockAccountApi(page: Page, initialDisplayName = 'Lucía Cliente') {
  const state = {
    displayName: initialDisplayName,
    favoriteIds: [MOCK_FAVORITE_PRODUCT.id],
    patchCalls: [] as Array<{ displayName: string }>,
    deleteFavoriteCalls: [] as string[],
  };

  await mockApi(page, async (route, request, url) => {
    if (url.pathname === '/me' && request.method() === 'GET') {
      await fulfillJson(route, {
        id: 'user-cliente-1',
        email: 'cliente@example.com',
        displayName: state.displayName,
        avatarUrl: null,
        role: 'customer',
      });
      return true;
    }

    if (url.pathname === '/me' && request.method() === 'PATCH') {
      const body = request.postDataJSON() as { displayName: string };
      state.displayName = body.displayName;
      state.patchCalls.push(body);
      await fulfillJson(route, {
        id: 'user-cliente-1',
        email: 'cliente@example.com',
        displayName: state.displayName,
        avatarUrl: null,
        role: 'customer',
      });
      return true;
    }

    if (url.pathname === '/me/favorites' && request.method() === 'GET') {
      const items = state.favoriteIds.includes(MOCK_FAVORITE_PRODUCT.id) ? [MOCK_FAVORITE_PRODUCT] : [];
      await fulfillJson(route, {
        productIds: [...state.favoriteIds],
        items,
      });
      return true;
    }

    if (url.pathname.startsWith('/me/favorites/') && request.method() === 'DELETE') {
      const productId = url.pathname.replace('/me/favorites/', '');
      state.deleteFavoriteCalls.push(productId);
      state.favoriteIds = state.favoriteIds.filter((id) => id !== productId);
      await fulfillNoContent(route);
      return true;
    }

    if (url.pathname === '/gallery/mine' && request.method() === 'GET') {
      await fulfillJson(route, MOCK_MY_GALLERY);
      return true;
    }

    return false;
  });

  return state;
}
