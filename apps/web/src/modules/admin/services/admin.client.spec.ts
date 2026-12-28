import type {
  ImageDto,
  ModelAdminDto,
  ProductAdminDto,
  StoreSettings,
} from '@cva/shared';
import { describe, expect, it, vi } from 'vitest';
import type { Api } from '@/shared/api/browser-client';
import {
  addProductImage,
  ADMIN_PATHS,
  attachProductModel,
  createAdminBackup,
  createAdminCategory,
  createAdminProduct,
  deleteAdminCategory,
  deleteAdminProduct,
  deleteGalleryPost,
  deleteProductImage,
  deleteProductModel,
  generateProductModelWithAi,
  getAdminProduct,
  getProductModel,
  loadAllProducts,
  moderateGalleryPost,
  reorderProductImages,
  saveAdminSettings,
  saveProductModelPoster,
  updateAdminCategory,
  updateAdminProduct,
  uploadProductImage,
  uploadProductModelFile,
} from './admin.client';

function createMockApi(): Api {
  return {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    del: vi.fn(),
    upload: vi.fn(),
  };
}

describe('admin.client', () => {
  it('loadAllProducts joins every page and drops repeated products', async () => {
    const api = createMockApi();
    const pages: Record<string, string[]> = { '': ['a', 'b'], '&page=2': ['b', 'c'], '&page=3': ['d'] };
    vi.mocked(api.get).mockImplementation(async (path: string) => ({
      items: pages[path.replace('/list?pageSize=2', '')].map((id) => ({ id })),
      total: 5,
      page: 1,
      pageSize: 2,
    }) as never);

    const all = await loadAllProducts(api, '/list?pageSize=2');

    expect(all.items.map((product) => product.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  describe('ADMIN_PATHS', () => {
    it('builds product paths with and without encoded query', () => {
      expect(ADMIN_PATHS.products()).toBe('/admin/products?pageSize=100');
      expect(ADMIN_PATHS.products('')).toBe('/admin/products?pageSize=100');
      expect(ADMIN_PATHS.products('mesa nórdica')).toBe(
        '/admin/products?pageSize=100&q=mesa%20n%C3%B3rdica',
      );
    });

    it('builds gallery paths by status and exposes static admin paths', () => {
      expect(ADMIN_PATHS.gallery('pending')).toBe('/admin/gallery?status=pending&pageSize=60');
      expect(ADMIN_PATHS.gallery('approved')).toBe('/admin/gallery?status=approved&pageSize=60');
      expect(ADMIN_PATHS.categories).toBe('/categories');
      expect(ADMIN_PATHS.galleryCounts).toBe('/admin/gallery/counts');
      expect(ADMIN_PATHS.settings).toBe('/settings/public');
      expect(ADMIN_PATHS.users).toBe('/admin/users');
      expect(ADMIN_PATHS.modelCapabilities).toBe('/admin/model-capabilities');
    });
  });

  describe('products', () => {
    it('gets, creates, updates, and deletes admin products', async () => {
      const api = createMockApi();
      const product = { id: 'p-1', name: 'Mesa' } as ProductAdminDto;
      vi.mocked(api.get).mockResolvedValue(product);
      vi.mocked(api.post).mockResolvedValue(product);
      vi.mocked(api.patch).mockResolvedValue(product);
      vi.mocked(api.del).mockResolvedValue(undefined);

      expect(await getAdminProduct(api, 'p-1')).toBe(product);
      expect(api.get).toHaveBeenCalledWith('/admin/products/p-1');

      expect(await createAdminProduct(api, { name: 'Mesa' })).toBe(product);
      expect(api.post).toHaveBeenCalledWith('/admin/products', { name: 'Mesa' });

      expect(await updateAdminProduct(api, 'p-1', { status: 'published' })).toBe(product);
      expect(api.patch).toHaveBeenCalledWith('/admin/products/p-1', { status: 'published' });

      await deleteAdminProduct(api, 'p-1');
      expect(api.del).toHaveBeenCalledWith('/admin/products/p-1');
    });
  });

  describe('product images', () => {
    it('uploads, adds, reorders, and deletes product images', async () => {
      const api = createMockApi();
      const file = new Blob(['img'], { type: 'image/webp' });
      const onProgress = vi.fn();
      const image = { id: 'img-1', url: 'https://cdn/img-1.webp' } as ImageDto;
      vi.mocked(api.upload).mockResolvedValue('products/p-1/img-1.webp');
      vi.mocked(api.post).mockResolvedValue(image);
      vi.mocked(api.put).mockResolvedValue([image]);
      vi.mocked(api.del).mockResolvedValue(undefined);

      expect(await uploadProductImage(api, 'p-1', file, onProgress)).toBe('products/p-1/img-1.webp');
      expect(api.upload).toHaveBeenCalledWith(
        '/admin/products/p-1/images/upload-url',
        file,
        undefined,
        onProgress,
      );

      expect(await addProductImage(api, 'p-1', 'products/p-1/img-1.webp')).toBe(image);
      expect(api.post).toHaveBeenCalledWith('/admin/products/p-1/images', {
        key: 'products/p-1/img-1.webp',
      });

      expect(await reorderProductImages(api, 'p-1', ['img-2', 'img-1'])).toEqual([image]);
      expect(api.put).toHaveBeenCalledWith('/admin/products/p-1/images/order', {
        ids: ['img-2', 'img-1'],
      });

      await deleteProductImage(api, 'p-1', 'img-1');
      expect(api.del).toHaveBeenCalledWith('/admin/products/p-1/images/img-1');
    });
  });

  describe('3D models', () => {
    it('handles model status, file upload, attach, AI generation, poster, and delete', async () => {
      const api = createMockApi();
      const model = { status: 'ready' } as ModelAdminDto;
      const glb = new Blob(['glb'], { type: 'model/gltf-binary' });
      const onProgress = vi.fn();
      vi.mocked(api.get).mockResolvedValue(model);
      vi.mocked(api.upload).mockResolvedValue('models/p-1/model.glb');
      vi.mocked(api.post).mockResolvedValue(model);
      vi.mocked(api.del).mockResolvedValue(undefined);

      expect(await getProductModel(api, 'p-1')).toBe(model);
      expect(api.get).toHaveBeenCalledWith('/admin/products/p-1/model');

      expect(await uploadProductModelFile(api, 'p-1', glb, 'model', onProgress)).toBe(
        'models/p-1/model.glb',
      );
      expect(api.upload).toHaveBeenCalledWith(
        '/admin/products/p-1/model/upload-url',
        glb,
        { kind: 'model' },
        onProgress,
      );

      expect(await attachProductModel(api, 'p-1', { source: 'upload', key: 'models/p-1/model.glb' })).toBe(
        model,
      );
      expect(api.post).toHaveBeenCalledWith('/admin/products/p-1/model', {
        source: 'upload',
        key: 'models/p-1/model.glb',
      });

      expect(await generateProductModelWithAi(api, 'p-1', ['k-1', 'k-2'])).toBe(model);
      expect(api.post).toHaveBeenCalledWith('/admin/products/p-1/model', {
        source: 'ai',
        imageKeys: ['k-1', 'k-2'],
      });

      expect(await saveProductModelPoster(api, 'p-1', 'posters/p-1.png')).toBe(model);
      expect(api.post).toHaveBeenCalledWith('/admin/products/p-1/model/poster', {
        key: 'posters/p-1.png',
      });

      await deleteProductModel(api, 'p-1');
      expect(api.del).toHaveBeenCalledWith('/admin/products/p-1/model');
    });
  });

  describe('categories, gallery moderation, settings, and backup', () => {
    it('creates, updates, and deletes categories', async () => {
      const api = createMockApi();
      vi.mocked(api.post).mockResolvedValue({ id: 'cat-1' });
      vi.mocked(api.patch).mockResolvedValue({ id: 'cat-1' });
      vi.mocked(api.del).mockResolvedValue(undefined);

      await createAdminCategory(api, 'Mesas');
      expect(api.post).toHaveBeenCalledWith('/admin/categories', { name: 'Mesas' });

      await updateAdminCategory(api, 'cat-1', { name: 'Sillas', sortOrder: 2 });
      expect(api.patch).toHaveBeenCalledWith('/admin/categories/cat-1', {
        name: 'Sillas',
        sortOrder: 2,
      });

      await deleteAdminCategory(api, 'cat-1');
      expect(api.del).toHaveBeenCalledWith('/admin/categories/cat-1');
    });

    it('moderates and deletes gallery posts', async () => {
      const api = createMockApi();
      vi.mocked(api.patch).mockResolvedValue({ id: 'g-1', status: 'approved' });
      vi.mocked(api.del).mockResolvedValue(undefined);

      await moderateGalleryPost(api, 'g-1', 'approved');
      expect(api.patch).toHaveBeenCalledWith('/admin/gallery/g-1', { status: 'approved' });

      await deleteGalleryPost(api, 'g-1');
      expect(api.del).toHaveBeenCalledWith('/admin/gallery/g-1');
    });

    it('saves settings and creates backups', async () => {
      const api = createMockApi();
      const settings = { storeName: 'CVA Muebles' } as StoreSettings;
      vi.mocked(api.patch).mockResolvedValue(settings);
      vi.mocked(api.post).mockResolvedValue({ file: 'backup.json' });

      expect(await saveAdminSettings(api, settings)).toBe(settings);
      expect(api.patch).toHaveBeenCalledWith('/admin/settings', settings);

      expect(await createAdminBackup(api)).toEqual({ file: 'backup.json' });
      expect(api.post).toHaveBeenCalledWith('/admin/backup');
    });
  });
});
