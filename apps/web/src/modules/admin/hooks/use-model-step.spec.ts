import { MAX_MODEL_UPLOAD_BYTES, type ModelAdminDto, type ProductAdminDto } from '@cva/shared';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Api } from '@/shared/api/browser-client';
import { useModelStep } from './use-model-step';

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
  useApiData: () => ({ data: { ai: false }, loading: false, error: null, reload: vi.fn() }),
}));

vi.mock('../services/admin.client', async () => {
  const actual = await vi.importActual<typeof import('../services/admin.client')>(
    '../services/admin.client',
  );
  return {
    ...actual,
    getProductModel: vi.fn(),
    uploadProductModelFile: vi.fn(),
    attachProductModel: vi.fn(),
    generateProductModelWithAi: vi.fn(),
    saveProductModelPoster: vi.fn(),
    deleteProductModel: vi.fn(),
  };
});

import {
  attachProductModel,
  deleteProductModel,
  getProductModel,
  uploadProductModelFile,
} from '../services/admin.client';

function makeProduct(modelAdmin: ModelAdminDto | null): ProductAdminDto {
  return {
    id: 'prod-1',
    slug: 'sillon-algarrobo',
    name: 'Sillón Algarrobo',
    description: '',
    price: null,
    widthCm: 80,
    depthCm: 85,
    heightCm: 90,
    woods: [],
    materials: '',
    featured: false,
    status: 'draft',
    category: { id: 'cat-1', slug: 'sillones', name: 'Sillones' },
    images: [],
    coverUrl: null,
    has3d: false,
    model: null,
    modelAdmin,
    createdAt: '2026-12-01T12:00:00.000Z',
    updatedAt: '2026-12-01T12:00:00.000Z',
  };
}

describe('useModelStep', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('rejects non-.glb files without calling API', () => {
    const product = makeProduct(null);
    const onChange = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useModelStep({ product, onChange }));

    const file = new File(['obj-content'], 'mesa.obj', { type: 'application/octet-stream' });

    act(() => {
      void result.current.uploadModel(file, 'upload');
    });

    expect(result.current.error).toContain('.glb');
    expect(uploadProductModelFile).not.toHaveBeenCalled();
    expect(attachProductModel).not.toHaveBeenCalled();
  });

  it('rejects files exceeding MAX_MODEL_UPLOAD_BYTES without calling API', () => {
    const product = makeProduct(null);
    const onChange = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useModelStep({ product, onChange }));

    const file = new File(['glb'], 'gigante.glb', { type: 'model/gltf-binary' });
    Object.defineProperty(file, 'size', { value: MAX_MODEL_UPLOAD_BYTES + 1 });

    act(() => {
      void result.current.uploadModel(file, 'upload');
    });

    expect(result.current.error).toBe('El archivo pesa más de 100 MB.');
    expect(uploadProductModelFile).not.toHaveBeenCalled();
    expect(attachProductModel).not.toHaveBeenCalled();
  });

  it('polls getProductModel every 2000ms while processing, stops on ready and calls onChange', async () => {
    vi.useFakeTimers();

    const processingModel = {
      source: 'upload',
      status: 'processing',
      glbUrl: null,
      posterUrl: null,
      error: null,
      warning: null,
      sizeBytes: null,
    } as ModelAdminDto;

    const readyModel = {
      ...processingModel,
      status: 'ready',
      glbUrl: 'https://cdn/model.glb',
    } as ModelAdminDto;

    vi.mocked(getProductModel)
      .mockResolvedValueOnce(processingModel)
      .mockResolvedValueOnce(readyModel);

    const onChange = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() =>
      useModelStep({ product: makeProduct(processingModel), onChange }),
    );

    expect(result.current.working).toBe(true);
    expect(getProductModel).not.toHaveBeenCalled();

    // Primera vuelta: 2000ms -> sigue processing
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(getProductModel).toHaveBeenCalledTimes(1);
    expect(getProductModel).toHaveBeenCalledWith(mockApi, 'prod-1');
    expect(onChange).not.toHaveBeenCalled();

    // Segunda vuelta: 4000ms -> pasa a ready, frena polling y llama onChange
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(getProductModel).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(result.current.model?.status).toBe('ready');
    expect(result.current.working).toBe(false);

    // No debe seguir consultando después de llegar a ready
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    expect(getProductModel).toHaveBeenCalledTimes(2);
  });

  it('clears polling interval on unmount without extra calls', async () => {
    vi.useFakeTimers();

    const processingModel = {
      source: 'upload',
      status: 'processing',
      glbUrl: null,
      posterUrl: null,
      error: null,
      warning: null,
      sizeBytes: null,
    } as ModelAdminDto;

    vi.mocked(getProductModel).mockResolvedValue(processingModel);

    const onChange = vi.fn().mockResolvedValue(undefined);
    const { unmount } = renderHook(() =>
      useModelStep({ product: makeProduct(processingModel), onChange }),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(getProductModel).toHaveBeenCalledTimes(1);

    unmount();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    expect(getProductModel).toHaveBeenCalledTimes(1);
  });

  it('uses controlled confirmation flow when removing the model', async () => {
    const readyModel = {
      source: 'upload',
      status: 'ready',
      glbUrl: 'https://cdn/model.glb',
      posterUrl: null,
      error: null,
      warning: null,
      sizeBytes: 1024,
    } as ModelAdminDto;
    vi.mocked(deleteProductModel).mockResolvedValue(undefined);

    const onChange = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() =>
      useModelStep({ product: makeProduct(readyModel), onChange }),
    );

    act(() => {
      result.current.requestRemoveModel();
    });
    expect(result.current.confirmingDelete).toBe(true);
    expect(deleteProductModel).not.toHaveBeenCalled();

    act(() => {
      result.current.cancelRemoveModel();
    });
    expect(result.current.confirmingDelete).toBe(false);
    expect(deleteProductModel).not.toHaveBeenCalled();

    act(() => {
      result.current.requestRemoveModel();
    });
    await act(async () => {
      await result.current.confirmRemoveModel();
    });
    expect(deleteProductModel).toHaveBeenCalledWith(mockApi, 'prod-1');
    expect(result.current.model).toBeNull();
    expect(result.current.confirmingDelete).toBe(false);
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
