import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Api } from '@/shared/api/browser-client';
import { useNewProductPhotos } from '../use-new-product-photos';

const { mockApi } = vi.hoisted(() => ({ mockApi: { post: vi.fn(), upload: vi.fn() } }));

vi.mock('@/shared/auth/auth-context', () => ({ useAuth: () => ({ api: mockApi as unknown as Api }) }));

const file = (name: string) => new File([name], name, { type: 'image/png' });

function setup() {
  const view = renderHook(() => useNewProductPhotos());
  act(() => view.result.current.add([file('a.png'), file('b.png'), file('c.png')]));
  return view;
}

describe('useNewProductPhotos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    URL.createObjectURL = vi.fn((source) => `blob:http://localhost/${(source as File).name}`);
    URL.revokeObjectURL = vi.fn();
    mockApi.upload.mockImplementation(async (_path: string, source: File) => `key-${source.name}`);
    mockApi.post.mockResolvedValue({});
  });

  it('uploads the photos in the order they are shown', async () => {
    const { result } = setup();
    act(() => result.current.place(2, 0));
    act(() => result.current.remove('blob:http://localhost/a.png'));

    let failed: number | undefined;
    await act(async () => {
      failed = await result.current.uploadTo('prod-1');
    });

    expect(failed).toBe(0);
    expect(mockApi.post.mock.calls).toEqual([
      ['/admin/products/prod-1/images', { key: 'key-c.png' }],
      ['/admin/products/prod-1/images', { key: 'key-b.png' }],
    ]);
    expect(result.current.progress).toBeNull();
  });

  it('keeps uploading after a failure and reports how many were lost', async () => {
    const { result } = setup();
    mockApi.upload.mockRejectedValueOnce(new Error('offline'));

    let failed: number | undefined;
    await act(async () => {
      failed = await result.current.uploadTo('prod-1');
    });

    expect(failed).toBe(1);
    expect(mockApi.post).toHaveBeenCalledTimes(2);
  });

  it('frees every picked file on unmount, removed ones included', () => {
    const { result, unmount } = setup();
    act(() => result.current.remove('blob:http://localhost/a.png'));
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(3);
  });
});
