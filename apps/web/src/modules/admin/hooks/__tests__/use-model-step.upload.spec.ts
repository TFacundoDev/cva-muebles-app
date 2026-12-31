import type { ModelAdminDto, ProductAdminDto } from '@cva/shared';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/shared/api/browser-client';
import { createMockApi } from '@/test/mocks';
import { useModelStep } from '../use-model-step';

const api = createMockApi();

vi.mock('@/shared/auth/auth-context', () => ({ useAuth: () => ({ api }) }));

const product = { id: 'prod-1', widthCm: 80, depthCm: 80, heightCm: null, modelAdmin: null } as ProductAdminDto;
const glb = new File(['glb'], 'Mesa.GLB', { type: 'model/gltf-binary' });
const pending = { status: 'pending', glbUrl: null } as ModelAdminDto;

const setup = () => renderHook(() => useModelStep({ product, onChange: vi.fn().mockResolvedValue(undefined) }));

describe('useModelStep al subir un archivo', () => {
  beforeEach(() => {
    vi.mocked(api.upload).mockReset();
    vi.mocked(api.post).mockReset();
    vi.mocked(api.del).mockReset();
  });

  it('informa el avance, registra el archivo y queda procesando', async () => {
    let report: (fraction: number) => void = () => {};
    let finish: (key: string) => void = () => {};
    vi.mocked(api.upload).mockImplementation((_path, _file, _extra, onProgress) => {
      report = onProgress ?? report;
      return new Promise((resolve) => {
        finish = resolve;
      });
    });
    let registered: (model: ModelAdminDto) => void = () => {};
    vi.mocked(api.post).mockReturnValue(
      new Promise((resolve) => {
        registered = resolve as typeof registered;
      }),
    );
    const { result, unmount } = setup();

    act(() => {
      void result.current.uploadModel(glb);
    });
    act(() => report(0.426));
    expect(result.current.progress).toBe('Subiendo… 43%');

    await act(async () => finish('models/mesa.glb'));
    expect(result.current.progress).toBe('Registrando…');
    expect(api.post).toHaveBeenCalledWith('/admin/products/prod-1/model', {
      source: 'upload',
      key: 'models/mesa.glb',
    });

    await act(async () => registered(pending));
    expect(result.current.progress).toBeNull();
    expect(result.current.working).toBe(true);
    unmount();
  });

  it('muestra el error del servidor y libera el selector', async () => {
    vi.mocked(api.upload).mockRejectedValue(new ApiError(400, 'Archivo inválido', ['sin mallas']));
    const { result } = setup();

    await act(async () => {
      await result.current.uploadModel(glb);
    });

    expect(result.current.error).toBe('Archivo inválido: sin mallas');
    expect(result.current.progress).toBeNull();
    expect(result.current.model).toBeNull();
  });

  it('no hace nada si no se eligió un archivo', () => {
    const { result } = setup();

    act(() => {
      void result.current.uploadModel(undefined);
    });

    expect(api.upload).not.toHaveBeenCalled();
    expect(result.current.error).toBeNull();
  });

  it('indica que faltan medidas cuando no están las tres', () => {
    expect(setup().result.current.hasDimensions).toBe(false);
  });

  it('conserva el modelo y muestra el error cuando no se puede quitar', async () => {
    vi.mocked(api.del).mockRejectedValue(new Error('No se pudo quitar'));
    const ready = { status: 'ready', glbUrl: 'https://cdn/m.glb' } as ModelAdminDto;
    const { result } = renderHook(() =>
      useModelStep({ product: { ...product, modelAdmin: ready }, onChange: vi.fn() }),
    );
    act(() => result.current.requestRemoveModel());

    await act(async () => {
      await result.current.confirmRemoveModel();
    });

    expect(result.current.error).toBe('No se pudo quitar');
    expect(result.current.model).toEqual(ready);
    expect(result.current.confirmingDelete).toBe(false);
    expect(result.current.deleting).toBe(false);
  });
});
