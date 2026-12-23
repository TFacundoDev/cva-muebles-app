import type { GalleryMineDto, MeDto, UploadTicketDto } from '@cva/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Api } from '@/shared/api/browser-client';
import { deleteAvatar, listMyGallery, updateProfile, uploadAvatar } from './account.client';

const sampleMe: MeDto = {
  id: 'u-1',
  email: 'ana@example.com',
  displayName: 'Ana Pérez',
  avatarUrl: 'https://cdn.example.com/avatar.webp',
  role: 'customer',
};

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

describe('account.client', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('updateProfile patches /me with the displayName payload', async () => {
    const api = createMockApi();
    vi.mocked(api.patch).mockResolvedValue(sampleMe);

    const result = await updateProfile(api, { displayName: 'Ana Pérez' });

    expect(api.patch).toHaveBeenCalledWith('/me', { displayName: 'Ana Pérez' });
    expect(result).toEqual(sampleMe);
  });

  it('uploadAvatar executes the 3-step upload flow', async () => {
    const api = createMockApi();
    const ticket: UploadTicketDto = {
      key: 'uploads/u-1/avatar.jpg',
      uploadUrl: 'https://storage.example.com/signed-put',
      method: 'PUT',
      headers: { 'Content-Type': 'image/jpeg' },
    };
    vi.mocked(api.post)
      .mockResolvedValueOnce(ticket)
      .mockResolvedValueOnce(sampleMe);

    const mockFetch = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', mockFetch);

    const file = new File(['avatar-bytes'], 'avatar.jpg', { type: 'image/jpeg' });
    const result = await uploadAvatar(api, file);

    expect(api.post).toHaveBeenNthCalledWith(1, '/me/avatar/upload-url', {
      contentType: 'image/jpeg',
      sizeBytes: file.size,
    });
    expect(mockFetch).toHaveBeenCalledWith(ticket.uploadUrl, {
      method: 'PUT',
      headers: ticket.headers,
      body: file,
    });
    expect(api.post).toHaveBeenNthCalledWith(2, '/me/avatar', { key: ticket.key });
    expect(result).toEqual(sampleMe);
  });

  it('uploadAvatar throws a friendly error if the signed PUT fails', async () => {
    const api = createMockApi();
    vi.mocked(api.post).mockResolvedValueOnce({
      key: 'uploads/u-1/avatar.jpg',
      uploadUrl: 'https://storage.example.com/signed-put',
      method: 'PUT',
      headers: { 'Content-Type': 'image/jpeg' },
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500 }));

    const file = new File(['avatar-bytes'], 'avatar.jpg', { type: 'image/jpeg' });

    await expect(uploadAvatar(api, file)).rejects.toThrow('No se pudo subir la foto. Probá de nuevo.');
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it('deleteAvatar calls DELETE /me/avatar', async () => {
    const api = createMockApi();
    const updated = { ...sampleMe, avatarUrl: null };
    vi.mocked(api.del).mockResolvedValue(updated);

    const result = await deleteAvatar(api);

    expect(api.del).toHaveBeenCalledWith('/me/avatar');
    expect(result).toEqual(updated);
  });

  it('listMyGallery fetches /gallery/mine', async () => {
    const api = createMockApi();
    const posts: GalleryMineDto[] = [
      {
        id: 'g-1',
        imageUrl: 'https://cdn.example.com/g1.webp',
        caption: 'En el comedor',
        authorName: 'Ana Pérez',
        authorAvatarUrl: null,
        product: { id: 'p-1', name: 'Mesa Algarrobo', slug: 'mesa-algarrobo', categorySlug: 'mesas' },
        createdAt: '2026-01-01T10:00:00.000Z',
        status: 'pending',
      },
    ];
    vi.mocked(api.get).mockResolvedValue(posts);

    const result = await listMyGallery(api);

    expect(api.get).toHaveBeenCalledWith('/gallery/mine');
    expect(result).toEqual(posts);
  });
});
