import { MAX_IMAGE_BYTES } from '@cva/shared';
import { act, renderHook } from '@testing-library/react';
import type { FormEvent } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createGalleryPost,
  GALLERY_CLIENT_PATHS,
  uploadGalleryPhoto,
} from '../services/gallery.client';
import { useUploadPhoto } from './use-upload-photo';

const mockUseAuth = vi.fn();
const mockUseApiData = vi.fn();

vi.mock('@/shared/auth/auth-context', () => ({
  useAuth: () => mockUseAuth(),
  useApiData: (path: string | null) => mockUseApiData(path),
}));

vi.mock('../services/gallery.client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/gallery.client')>();
  return {
    ...actual,
    uploadGalleryPhoto: vi.fn(),
    createGalleryPost: vi.fn(),
  };
});

describe('useUploadPhoto', () => {
  const mockApi = {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    del: vi.fn(),
    upload: vi.fn(),
  };
  let reloadMine: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockUseAuth.mockReset();
    mockUseApiData.mockReset();
    vi.mocked(uploadGalleryPhoto).mockReset();
    vi.mocked(createGalleryPost).mockReset();

    reloadMine = vi.fn().mockResolvedValue(undefined);
    mockUseAuth.mockReturnValue({
      status: 'user',
      me: { id: 'u-1', email: 'clienta@cva.test', displayName: 'Lucía', role: 'user' },
      api: mockApi,
      signOut: vi.fn().mockResolvedValue(undefined),
    });
    mockUseApiData.mockImplementation((path: string | null) => {
      if (path === GALLERY_CLIENT_PATHS.mine) {
        return { data: [], error: null, loading: false, reload: reloadMine, setData: vi.fn() };
      }
      return { data: null, error: null, loading: false, reload: vi.fn(), setData: vi.fn() };
    });

    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview-1');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects files with an unsupported MIME type without generating a preview', () => {
    const { result } = renderHook(() => useUploadPhoto());
    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });

    act(() => {
      result.current.choose(badFile);
    });

    expect(result.current.error).toBe('Elegí una foto en formato JPG, PNG o WebP.');
    expect(result.current.file).toBeNull();
    expect(result.current.preview).toBeNull();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it('rejects files larger than MAX_IMAGE_BYTES without generating a preview', () => {
    const { result } = renderHook(() => useUploadPhoto());
    const oversizedFile = new File(['img'], 'big.jpg', { type: 'image/jpeg' });
    Object.defineProperty(oversizedFile, 'size', { value: MAX_IMAGE_BYTES + 1 });

    act(() => {
      result.current.choose(oversizedFile);
    });

    expect(result.current.error).toBe('La foto pesa más de 10 MB. Elegí una más liviana.');
    expect(result.current.file).toBeNull();
    expect(result.current.preview).toBeNull();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it('creates a preview URL for a valid file and revokes it on file change and unmount', () => {
    vi.mocked(URL.createObjectURL)
      .mockReturnValueOnce('blob:preview-1')
      .mockReturnValueOnce('blob:preview-2');

    const { result, unmount } = renderHook(() => useUploadPhoto());
    const firstFile = new File(['img-1'], 'living.jpg', { type: 'image/jpeg' });
    const secondFile = new File(['img-2'], 'comedor.webp', { type: 'image/webp' });

    act(() => {
      result.current.choose(firstFile);
    });

    expect(URL.createObjectURL).toHaveBeenCalledWith(firstFile);
    expect(result.current.preview).toBe('blob:preview-1');
    expect(result.current.error).toBeNull();

    act(() => {
      result.current.choose(secondFile);
    });

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview-1');
    expect(URL.createObjectURL).toHaveBeenCalledWith(secondFile);
    expect(result.current.preview).toBe('blob:preview-2');

    unmount();

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview-2');
  });

  it('uploads the photo, creates the post, resets the form, and reloads mine on submit', async () => {
    vi.mocked(uploadGalleryPhoto).mockResolvedValue('gallery/uploaded.jpg');
    vi.mocked(createGalleryPost).mockResolvedValue({ id: 'post-1' });

    const { result } = renderHook(() => useUploadPhoto());
    const validFile = new File(['img-bytes'], 'living.jpg', { type: 'image/jpeg' });

    act(() => {
      result.current.setProductId('prod-1');
      result.current.choose(validFile);
      result.current.setCaption('Quedó hermoso');
      result.current.setConsent(true);
    });

    const preventDefault = vi.fn();
    await act(async () => {
      await result.current.submit({ preventDefault } as unknown as FormEvent);
    });

    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(uploadGalleryPhoto).toHaveBeenCalledWith(mockApi, validFile, expect.any(Function));
    expect(createGalleryPost).toHaveBeenCalledWith(mockApi, {
      key: 'gallery/uploaded.jpg',
      productId: 'prod-1',
      caption: 'Quedó hermoso',
      consent: true,
    });
    expect(result.current.sent).toBe(true);
    expect(result.current.file).toBeNull();
    expect(result.current.preview).toBeNull();
    expect(result.current.caption).toBe('');
    expect(result.current.consent).toBe(false);
    expect(result.current.progress).toBeNull();
    expect(result.current.error).toBeNull();
    expect(reloadMine).toHaveBeenCalledTimes(1);
  });
});
