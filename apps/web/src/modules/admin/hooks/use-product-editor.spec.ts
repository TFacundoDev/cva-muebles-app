import type { ImageDto, ProductAdminDto } from '@cva/shared';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Api } from '@/shared/api/browser-client';
import {
  useProductDataStep,
  useProductPhotosStep,
  useProductPublishStep,
} from './use-product-editor';

const mockApi: Api = {
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  put: vi.fn(),
  del: vi.fn(),
  upload: vi.fn(),
};

vi.mock('@/shared/auth/auth-context', () => ({
  useAuth: () => ({ api: mockApi }),
  useApiData: () => ({ data: [], loading: false, error: null, reload: vi.fn() }),
}));

vi.mock('../services/admin.client', async () => {
  const actual = await vi.importActual<typeof import('../services/admin.client')>(
    '../services/admin.client',
  );
  return {
    ...actual,
    createAdminProduct: vi.fn(),
    updateAdminProduct: vi.fn(),
    reorderProductImages: vi.fn(),
    deleteProductImage: vi.fn(),
  };
});

import {
  createAdminProduct,
  deleteProductImage,
  reorderProductImages,
  updateAdminProduct,
} from '../services/admin.client';

const CATEGORY_ID = '11111111-1111-4111-8111-111111111111';

function makeProduct(overrides: Partial<ProductAdminDto> = {}): ProductAdminDto {
  return {
    id: 'prod-1',
    slug: 'mesa-algarrobo',
    name: 'Mesa Algarrobo',
    description: 'Mesa maciza',
    price: 250000,
    widthCm: 180,
    depthCm: 90,
    heightCm: 76,
    woods: ['Algarrobo'],
    materials: 'Algarrobo macizo',
    featured: false,
    status: 'draft',
    category: { id: CATEGORY_ID, slug: 'mesas', name: 'Mesas' },
    images: [
      { id: 'img-1', url: 'https://cdn/1.webp', sortOrder: 0 },
      { id: 'img-2', url: 'https://cdn/2.webp', sortOrder: 1 },
      { id: 'img-3', url: 'https://cdn/3.webp', sortOrder: 2 },
    ] as ImageDto[],
    coverUrl: 'https://cdn/1.webp',
    has3d: false,
    model: null,
    modelAdmin: null,
    ...overrides,
  } as ProductAdminDto;
}

describe('useProductEditor step hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('useProductDataStep', () => {
    it('fails Zod validation on empty name without calling API', async () => {
      const onSaved = vi.fn();
      const { result } = renderHook(() =>
        useProductDataStep({ product: null, onSaved }),
      );

      await act(async () => {
        await result.current.save();
      });

      expect(result.current.message?.kind).toBe('error');
      expect(result.current.message?.text).toContain('Revisá');
      expect(createAdminProduct).not.toHaveBeenCalled();
      expect(updateAdminProduct).not.toHaveBeenCalled();
      expect(onSaved).not.toHaveBeenCalled();
    });

    it('fails Zod validation on invalid negative price without calling API', async () => {
      const onSaved = vi.fn();
      const { result } = renderHook(() =>
        useProductDataStep({
          product: makeProduct({ price: -10 }),
          onSaved,
        }),
      );

      await act(async () => {
        await result.current.save();
      });

      expect(result.current.message?.kind).toBe('error');
      expect(result.current.message?.text).toContain('Precio');
      expect(createAdminProduct).not.toHaveBeenCalled();
      expect(updateAdminProduct).not.toHaveBeenCalled();
    });

    it('creates a new product when product is null and data is valid', async () => {
      const saved = makeProduct({ id: 'prod-new', name: 'Silla Lapacho' });
      vi.mocked(createAdminProduct).mockResolvedValue(saved);
      const onSaved = vi.fn();

      const { result } = renderHook(() =>
        useProductDataStep({ product: null, onSaved }),
      );

      act(() => {
        result.current.set('name')({ target: { value: 'Silla Lapacho' } });
        result.current.set('categoryId')({ target: { value: CATEGORY_ID } });
        result.current.set('price')({ target: { value: '120000' } });
      });

      await act(async () => {
        await result.current.save();
      });

      expect(createAdminProduct).toHaveBeenCalledTimes(1);
      expect(createAdminProduct).toHaveBeenCalledWith(
        mockApi,
        expect.objectContaining({
          name: 'Silla Lapacho',
          categoryId: CATEGORY_ID,
          price: 120000,
        }),
      );
      expect(onSaved).toHaveBeenCalledWith(saved, true);
      expect(result.current.message).toEqual({ kind: 'ok', text: 'Datos guardados.' });
    });

    it('updates an existing product when product is provided and data is valid', async () => {
      const existing = makeProduct();
      const updated = makeProduct({ name: 'Mesa Algarrobo XL' });
      vi.mocked(updateAdminProduct).mockResolvedValue(updated);
      const onSaved = vi.fn();

      const { result } = renderHook(() =>
        useProductDataStep({ product: existing, onSaved }),
      );

      act(() => {
        result.current.set('name')({ target: { value: 'Mesa Algarrobo XL' } });
      });

      await act(async () => {
        await result.current.save();
      });

      expect(updateAdminProduct).toHaveBeenCalledTimes(1);
      expect(updateAdminProduct).toHaveBeenCalledWith(
        mockApi,
        'prod-1',
        expect.objectContaining({ name: 'Mesa Algarrobo XL' }),
      );
      expect(onSaved).toHaveBeenCalledWith(updated, false);
      expect(result.current.message).toEqual({ kind: 'ok', text: 'Datos guardados.' });
    });
  });

  describe('useProductPhotosStep', () => {
    it('move(index, step) calls reorderProductImages with ids in the new order', async () => {
      const product = makeProduct();
      const reordered = [product.images[1], product.images[0], product.images[2]];
      vi.mocked(reorderProductImages).mockResolvedValue(reordered);
      const onChange = vi.fn();

      const { result } = renderHook(() =>
        useProductPhotosStep({ product, onChange }),
      );

      await act(async () => {
        await result.current.move(0, 1);
      });

      expect(reorderProductImages).toHaveBeenCalledWith(mockApi, 'prod-1', [
        'img-2',
        'img-1',
        'img-3',
      ]);
      expect(onChange.mock.calls[0][0](product)).toEqual(
        expect.objectContaining({
          images: reordered,
          coverUrl: reordered[0].url,
        }),
      );
    });

    it('remove calls deleteProductImage and removes the image from product', async () => {
      const product = makeProduct();
      vi.mocked(deleteProductImage).mockResolvedValue(undefined);
      const onChange = vi.fn();

      const { result } = renderHook(() =>
        useProductPhotosStep({ product, onChange }),
      );

      await act(async () => {
        await result.current.remove(product.images[0]);
      });

      expect(deleteProductImage).toHaveBeenCalledWith(mockApi, 'prod-1', 'img-1');
      expect(onChange.mock.calls[0][0](product)).toEqual(
        expect.objectContaining({
          images: [product.images[1], product.images[2]],
          coverUrl: product.images[1].url,
        }),
      );
    });

    it('reports the photos lost while creating the product', () => {
      const { result } = renderHook(() =>
        useProductPhotosStep({ product: makeProduct(), failedPhotos: 2, onChange: vi.fn() }),
      );
      expect(result.current.error).toContain('2 fotos no se pudieron subir');
    });

    it('keeps changes made to the product while a photo was being removed', async () => {
      const product = makeProduct();
      vi.mocked(deleteProductImage).mockResolvedValue(undefined);
      const onChange = vi.fn();
      const { result } = renderHook(() => useProductPhotosStep({ product, onChange }));

      await act(async () => {
        await result.current.remove(product.images[0]);
      });

      const latest = makeProduct({ status: 'published', images: product.images.slice(0, 2) });
      expect(onChange.mock.calls[0][0](latest)).toMatchObject({ status: 'published', images: [product.images[1]] });
    });
  });

  describe('useProductPublishStep', () => {
    it('setStatus("published") calls updateAdminProduct with { status: "published" }', async () => {
      const product = makeProduct({ status: 'draft' });
      const published = makeProduct({ status: 'published' });
      vi.mocked(updateAdminProduct).mockResolvedValue(published);
      const onChange = vi.fn();

      const { result } = renderHook(() =>
        useProductPublishStep({ product, onChange, onBeforePublish: async () => true }),
      );

      await act(async () => {
        await result.current.setStatus('published');
      });

      expect(updateAdminProduct).toHaveBeenCalledWith(mockApi, 'prod-1', {
        status: 'published',
      });
      expect(onChange).toHaveBeenCalledWith(published);
      expect(result.current.busy).toBe(false);
    });
  });
});
