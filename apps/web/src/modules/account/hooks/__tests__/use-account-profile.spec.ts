import { MAX_IMAGE_BYTES } from '@cva/shared';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth as mockUseAuth } from '@/test/auth-context.mock';
import { createMockApi, makeAuth } from '@/test/mocks';
import { useAccountProfile } from '../use-account-profile';

vi.mock('@/shared/auth/auth-context', async () => (await import('@/test/auth-context.mock')).authContextMock);

const api = createMockApi();
const refreshMe = vi.fn();
const fetchMock = vi.fn();
const photo = new File(['bytes'], 'yo.png', { type: 'image/png' });
const ticket = { uploadUrl: 'http://storage.test/put', method: 'PUT', headers: {}, key: 'avatars/1.png' };

const setup = () => renderHook(() => useAccountProfile()).result;

describe('useAccountProfile', () => {
  beforeEach(() => {
    vi.mocked(api.patch).mockReset().mockResolvedValue({});
    vi.mocked(api.post).mockReset().mockResolvedValueOnce(ticket).mockResolvedValue({});
    vi.mocked(api.del).mockReset().mockResolvedValue({});
    refreshMe.mockReset().mockResolvedValue(undefined);
    fetchMock.mockReset().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    mockUseAuth.mockReturnValue(makeAuth({ api, refreshMe }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('guarda el nombre sin espacios sobrantes y confirma', async () => {
    const result = setup();

    await act(async () => {
      expect(await result.current.saveDisplayName('  Ana  ')).toBe(true);
    });

    expect(api.patch).toHaveBeenCalledWith('/me', { displayName: 'Ana' });
    expect(refreshMe).toHaveBeenCalled();
    expect(result.current.success).toBe('Nombre actualizado correctamente.');
    expect(result.current.savingName).toBe(false);
  });

  it('rechaza un nombre demasiado corto sin llamar a la API', async () => {
    const result = setup();

    await act(async () => {
      expect(await result.current.saveDisplayName('A')).toBe(false);
    });

    expect(result.current.error).toBe('Poné un nombre de al menos 2 caracteres');
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('muestra el error si no se puede guardar el nombre y lo limpia a pedido', async () => {
    vi.mocked(api.patch).mockRejectedValue(new Error('Sin conexión'));
    const result = setup();

    await act(async () => {
      await result.current.saveDisplayName('Ana');
    });
    expect(result.current.error).toBe('Sin conexión');
    expect(result.current.success).toBeNull();

    act(() => result.current.clearMessages());
    expect(result.current.error).toBeNull();
  });

  it('sube la foto, la confirma y actualiza el perfil', async () => {
    const result = setup();

    await act(async () => {
      expect(await result.current.changeAvatar(photo)).toBe(true);
    });

    expect(fetchMock).toHaveBeenCalledWith(ticket.uploadUrl, { method: 'PUT', headers: {}, body: photo });
    expect(api.post).toHaveBeenLastCalledWith('/me/avatar', { key: 'avatars/1.png' });
    expect(result.current.success).toBe('Foto de perfil actualizada.');
    expect(result.current.uploadingAvatar).toBe(false);
  });

  it('rechaza formatos que no son imagen', async () => {
    const result = setup();

    await act(async () => {
      await result.current.changeAvatar(new File(['x'], 'nota.txt', { type: 'text/plain' }));
    });

    expect(result.current.error).toBe('Formato no soportado. Usá una imagen JPG, PNG o WebP.');
    expect(api.post).not.toHaveBeenCalled();
  });

  it.each([
    ['vacía', 0],
    ['de más de 10 MB', MAX_IMAGE_BYTES + 1],
  ])('rechaza una imagen %s', async (_label, size) => {
    const file = new File(['x'], 'yo.jpg', { type: 'image/jpeg' });
    Object.defineProperty(file, 'size', { value: size });
    const result = setup();

    await act(async () => {
      expect(await result.current.changeAvatar(file)).toBe(false);
    });

    expect(result.current.error).toBe('La imagen es muy pesada. Máximo 10 MB.');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('avisa si el almacenamiento rechaza la foto', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }));
    const result = setup();

    await act(async () => {
      expect(await result.current.changeAvatar(photo)).toBe(false);
    });

    expect(result.current.error).toBe('No se pudo subir la foto. Probá de nuevo.');
    expect(refreshMe).not.toHaveBeenCalled();
  });

  it('quita la foto y confirma', async () => {
    const result = setup();

    await act(async () => {
      expect(await result.current.removeAvatar()).toBe(true);
    });

    expect(api.del).toHaveBeenCalledWith('/me/avatar');
    expect(result.current.success).toBe('Foto de perfil eliminada.');
    expect(result.current.deletingAvatar).toBe(false);
  });

  it('muestra el error si no se puede quitar la foto', async () => {
    vi.mocked(api.del).mockRejectedValue(new Error('Sin conexión'));
    const result = setup();

    await act(async () => {
      expect(await result.current.removeAvatar()).toBe(false);
    });

    expect(result.current.error).toBe('Sin conexión');
  });
});
