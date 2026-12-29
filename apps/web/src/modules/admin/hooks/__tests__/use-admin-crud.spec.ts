import type { CategoryDto, GalleryAdminDto, ProductAdminSummaryDto, StoreSettings } from '@cva/shared';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth as mockUseAuth, useApiData as mockUseApiData } from '@/test/auth-context.mock';
import { GALLERY_CHANGED } from '../../constants/events';
import { useAdminCategories } from '../use-admin-categories';
import { useAdminGallery } from '../use-admin-gallery';
import { useAdminProducts } from '../use-admin-products';
import { useAdminSettings } from '../use-admin-settings';

vi.mock('@/shared/auth/auth-context', async () => (await import('@/test/auth-context.mock')).authContextMock);

const sampleProduct: ProductAdminSummaryDto = {
  id: 'prod-1',
  name: 'Sillón Algarrobo',
  slug: 'sillon-algarrobo',
  price: null,
  woods: [],
  status: 'published',
  featured: false,
  has3d: false,
  modelStatus: null,
  coverUrl: null,
  category: { id: 'cat-1', name: 'Living', slug: 'living' },
  updatedAt: '2026-12-01T12:00:00.000Z',
};

const sampleCategories: CategoryDto[] = [
  { id: 'cat-1', name: 'Living', slug: 'living', sortOrder: 0 },
  { id: 'cat-2', name: 'Comedor', slug: 'comedor', sortOrder: 1 },
];

const samplePost: GalleryAdminDto = {
  id: 'post-1',
  imageUrl: 'https://cdn.example.com/1.jpg',
  authorName: 'Ana',
  authorAvatarUrl: null,
  authorEmail: 'ana@example.com',
  caption: '',
  status: 'pending',
  createdAt: '2026-12-01T12:00:00.000Z',
  moderatedAt: null,
  product: { id: 'prod-1', name: 'Sillón Algarrobo', slug: 'sillon-algarrobo', categorySlug: 'living' },
};

const sampleSettings: StoreSettings = {
  storeName: 'CVA Muebles',
  tagline: 'Carpintería · Corrientes',
  whatsappNumber: '5493794123456',
  whatsappMessage: 'Hola, me interesa {producto} ({link}). ¿Está disponible?',
  address: 'Av. 3 de Abril 1200',
  city: 'Corrientes Capital',
  hours: 'Lunes a sábado de 9 a 13',
  mapEmbedUrl: '',
  mapLink: '',
  aboutTitle: 'Madera trabajada con tiempo',
  aboutText: 'Historia del taller.',
};

describe('admin CRUD hooks', () => {
  beforeEach(() => {
    mockUseAuth.mockReset();
    mockUseApiData.mockReset();
    vi.restoreAllMocks();
  });

  describe('useAdminProducts', () => {
    it('toggles status between published and hidden and reloads', async () => {
      const patch = vi.fn().mockResolvedValue({});
      const reload = vi.fn().mockResolvedValue(undefined);
      mockUseAuth.mockReturnValue({ api: { patch, del: vi.fn() } });
      mockUseApiData.mockReturnValue({
        data: { items: [sampleProduct], total: 1, page: 1, pageSize: 100 },
        error: null,
        loading: false,
        reload,
      });

      const { result } = renderHook(() => useAdminProducts());

      await act(async () => {
        await result.current.toggle(sampleProduct);
      });
      expect(patch).toHaveBeenCalledWith('/admin/products/prod-1', { status: 'hidden' });
      expect(reload).toHaveBeenCalledTimes(1);

      await act(async () => {
        await result.current.toggle({ ...sampleProduct, status: 'hidden' });
      });
      expect(patch).toHaveBeenCalledWith('/admin/products/prod-1', { status: 'published' });
      expect(reload).toHaveBeenCalledTimes(2);
    });

    it('uses controlled confirmation flow when removing a product', async () => {
      const del = vi.fn().mockResolvedValue(undefined);
      const reload = vi.fn().mockResolvedValue(undefined);
      mockUseAuth.mockReturnValue({ api: { patch: vi.fn(), del } });
      mockUseApiData.mockReturnValue({
        data: { items: [sampleProduct], total: 1, page: 1, pageSize: 100 },
        error: null,
        loading: false,
        reload,
      });

      const { result } = renderHook(() => useAdminProducts());

      act(() => {
        result.current.requestRemove(sampleProduct);
      });
      expect(result.current.pendingDelete).toEqual(sampleProduct);
      expect(del).not.toHaveBeenCalled();

      act(() => {
        result.current.cancelRemove();
      });
      expect(result.current.pendingDelete).toBeNull();
      expect(del).not.toHaveBeenCalled();

      act(() => {
        result.current.requestRemove(sampleProduct);
      });
      await act(async () => {
        await result.current.confirmRemove();
      });
      expect(del).toHaveBeenCalledWith('/admin/products/prod-1');
      expect(reload).toHaveBeenCalledTimes(1);
      expect(result.current.pendingDelete).toBeNull();
    });
  });

  describe('useAdminCategories', () => {
    it('supports create, rename, move and remove', async () => {
      const post = vi.fn().mockResolvedValue({});
      const patch = vi.fn().mockResolvedValue({});
      const del = vi.fn().mockResolvedValue(undefined);
      const reload = vi.fn().mockResolvedValue(undefined);

      mockUseAuth.mockReturnValue({ api: { post, patch, del } });
      mockUseApiData.mockReturnValue({
        data: sampleCategories,
        error: null,
        loading: false,
        reload,
      });

      const { result } = renderHook(() => useAdminCategories());

      // create
      act(() => {
        result.current.setName('Exterior');
      });
      await act(async () => {
        await result.current.create();
      });
      expect(post).toHaveBeenCalledWith('/admin/categories', { name: 'Exterior' });
      expect(result.current.name).toBe('');

      // rename
      act(() => {
        result.current.setEditing({ id: 'cat-1', name: 'Sala' });
      });
      await act(async () => {
        await result.current.rename();
      });
      expect(patch).toHaveBeenCalledWith('/admin/categories/cat-1', { name: 'Sala' });
      expect(result.current.editing).toBeNull();

      // move(index, step) updates sortOrder in parallel
      patch.mockClear();
      await act(async () => {
        await result.current.move(0, 1);
      });
      expect(patch).toHaveBeenCalledWith('/admin/categories/cat-2', { sortOrder: 0 });
      expect(patch).toHaveBeenCalledWith('/admin/categories/cat-1', { sortOrder: 1 });

      // remove (controlled confirmation)
      act(() => {
        result.current.requestRemove(sampleCategories[0]);
      });
      expect(result.current.pendingDelete).toEqual(sampleCategories[0]);
      await act(async () => {
        await result.current.confirmRemove();
      });
      expect(del).toHaveBeenCalledWith('/admin/categories/cat-1');
      expect(result.current.pendingDelete).toBeNull();
    });

    it('does not start a second move while one is being saved', async () => {
      const pending: (() => void)[] = [];
      const patch = vi.fn(() => new Promise<void>((resolve) => pending.push(resolve)));
      mockUseAuth.mockReturnValue({ api: { patch } });
      mockUseApiData.mockReturnValue({
        data: sampleCategories,
        error: null,
        loading: false,
        reload: vi.fn(),
      });
      const { result } = renderHook(() => useAdminCategories());

      let first: Promise<void> = Promise.resolve();
      act(() => {
        first = result.current.move(0, 1);
        void result.current.move(1, 0);
      });
      expect(result.current.moving).toBe(true);
      expect(patch).toHaveBeenCalledTimes(2);

      await act(async () => {
        for (const resolve of pending) resolve();
        await first;
      });
    });
  });

  describe('useAdminGallery', () => {
    it('reloads posts and counts and dispatches GALLERY_CHANGED on moderate and remove', async () => {
      const patch = vi.fn().mockResolvedValue({});
      const del = vi.fn().mockResolvedValue(undefined);
      const reloadPosts = vi.fn().mockResolvedValue(undefined);
      const reloadCounts = vi.fn().mockResolvedValue(undefined);
      const eventSpy = vi.fn();
      window.addEventListener(GALLERY_CHANGED, eventSpy);

      mockUseAuth.mockReturnValue({ api: { patch, del } });
      mockUseApiData.mockImplementation((path: string | null) => {
        if (path === '/admin/gallery/counts') {
          return {
            data: { pending: 1, approved: 0, rejected: 0, hidden: 0 },
            error: null,
            loading: false,
            reload: reloadCounts,
          };
        }
        return {
          data: { items: [samplePost], total: 1, page: 1, pageSize: 60 },
          error: null,
          loading: false,
          reload: reloadPosts,
        };
      });

      const { result } = renderHook(() => useAdminGallery());

      await act(async () => {
        await result.current.moderate(samplePost, 'approved');
      });
      expect(patch).toHaveBeenCalledWith('/admin/gallery/post-1', { status: 'approved' });
      expect(reloadPosts).toHaveBeenCalledTimes(1);
      expect(reloadCounts).toHaveBeenCalledTimes(1);
      expect(eventSpy).toHaveBeenCalledTimes(1);

      act(() => {
        result.current.requestRemove(samplePost);
      });
      expect(result.current.pendingDelete).toEqual(samplePost);
      await act(async () => {
        await result.current.confirmRemove();
      });
      expect(del).toHaveBeenCalledWith('/admin/gallery/post-1');
      expect(reloadPosts).toHaveBeenCalledTimes(2);
      expect(reloadCounts).toHaveBeenCalledTimes(2);
      expect(eventSpy).toHaveBeenCalledTimes(2);
      expect(result.current.pendingDelete).toBeNull();

      window.removeEventListener(GALLERY_CHANGED, eventSpy);
    });
  });

  describe('useAdminSettings', () => {
    it('validates with settingsSchema, saves with saveAdminSettings and runs backup', async () => {
      const updated: StoreSettings = { ...sampleSettings, storeName: 'CVA Taller' };
      const patch = vi.fn().mockResolvedValue(updated);
      const post = vi.fn().mockResolvedValue({ file: 'backup-2026.sql.gz' });

      mockUseAuth.mockReturnValue({ api: { patch, post } });
      mockUseApiData.mockReturnValue({
        data: sampleSettings,
        error: null,
        loading: false,
        reload: vi.fn(),
      });

      const { result } = renderHook(() => useAdminSettings());
      expect(result.current.form).toEqual(sampleSettings);

      // Invalid WhatsApp number fails validation and does not call patch
      act(() => {
        result.current.update('whatsappNumber', 'invalid');
      });
      await act(async () => {
        await result.current.save();
      });
      expect(patch).not.toHaveBeenCalled();
      expect(result.current.errors.whatsappNumber).toBeDefined();

      // Valid update calls saveAdminSettings
      act(() => {
        result.current.update('whatsappNumber', '5493794123456');
        result.current.update('storeName', 'CVA Taller');
      });
      await act(async () => {
        await result.current.save();
      });
      expect(patch).toHaveBeenCalledWith('/admin/settings', updated);
      expect(result.current.saved).toBe(true);

      // Backup
      await act(async () => {
        await result.current.runBackup();
      });
      expect(post).toHaveBeenCalledWith('/admin/backup');
      expect(result.current.backup).toBe('Copia guardada.');
    });
  });
});
