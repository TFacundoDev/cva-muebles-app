import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LOGO_CHANGED } from '../../constants/events';
import { useStoreLogo } from '../use-store-logo';

const api = { upload: vi.fn(), post: vi.fn(), del: vi.fn() };
vi.mock('@/shared/auth/auth-context', () => ({ useAuth: () => ({ api }) }));

const image = (type = 'image/png') => new File(['x'], 'logo', { type });

describe('useStoreLogo', () => {
  beforeEach(() => vi.resetAllMocks());

  it('uploads the image, sets it as logo and tells the rest of the panel', async () => {
    api.upload.mockResolvedValue('logo/key.png');
    api.post.mockResolvedValue({ logoUrl: '/nuevo.png' });
    const changed = vi.fn();
    window.addEventListener(LOGO_CHANGED, changed);
    const { result } = renderHook(() => useStoreLogo('/viejo.png'));
    expect(result.current.url).toBe('/viejo.png');

    const file = image();
    await act(() => result.current.upload(file));
    window.removeEventListener(LOGO_CHANGED, changed);

    expect(api.upload).toHaveBeenCalledWith('/admin/settings/logo/upload-url', file);
    expect(api.post).toHaveBeenCalledWith('/admin/settings/logo', { key: 'logo/key.png' });
    expect(result.current.url).toBe('/nuevo.png');
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('goes back to the default mark', async () => {
    api.del.mockResolvedValue({ logoUrl: null });
    const { result } = renderHook(() => useStoreLogo('/viejo.png'));

    await act(() => result.current.remove());

    expect(result.current.url).toBeNull();
  });

  it('rejects other files and heavy images without uploading', async () => {
    const { result } = renderHook(() => useStoreLogo(null));

    await act(() => result.current.upload(image('image/svg+xml')));
    expect(result.current.error).toBe('Usá una imagen JPG, PNG o WebP.');

    const heavy = image();
    Object.defineProperty(heavy, 'size', { value: 50 * 1024 * 1024 });
    await act(() => result.current.upload(heavy));
    expect(result.current.error).toBe('La imagen pesa demasiado. El máximo es 10 MB.');
    expect(api.upload).not.toHaveBeenCalled();
  });

  it('keeps the current logo when the upload fails', async () => {
    api.upload.mockRejectedValue(new Error('sin red'));
    const { result } = renderHook(() => useStoreLogo('/viejo.png'));

    await act(() => result.current.upload(image()));

    expect(result.current).toMatchObject({ url: '/viejo.png', busy: false });
    expect(result.current.error).toBeTruthy();
  });
});
