import { afterEach, describe, expect, it, vi } from 'vitest';
import { PUBLIC_API_URL } from '@/shared/config/env';
import { ApiError, createApi, errorMessage } from '../browser-client';

function mockJsonResponse(status: number, body: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('browser-client', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('ApiError.full', () => {
    it('returns message when details is empty', () => {
      const err = new ApiError(400, 'Datos inválidos');
      expect(err.full).toBe('Datos inválidos');
    });

    it('returns message with joined details when details are present', () => {
      const err = new ApiError(400, 'Datos inválidos', ['Nombre requerido', 'Precio mayor a 0']);
      expect(err.full).toBe('Datos inválidos: Nombre requerido; Precio mayor a 0');
    });
  });

  describe('errorMessage', () => {
    it('returns error.full for ApiError', () => {
      const err = new ApiError(422, 'Error de validación', ['Slug duplicado']);
      expect(errorMessage(err)).toBe('Error de validación: Slug duplicado');
    });

    it('returns error.message for standard Error', () => {
      expect(errorMessage(new Error('Algo falló'))).toBe('Algo falló');
    });

    it('returns fallback message for unknown values', () => {
      expect(errorMessage('boom')).toBe('Ocurrió un error inesperado');
      expect(errorMessage(null)).toBe('Ocurrió un error inesperado');
      expect(errorMessage(42)).toBe('Ocurrió un error inesperado');
    });
  });

  describe('createApi', () => {
    it('sends Authorization header when getToken returns a token', async () => {
      const fetchMock = vi.fn().mockResolvedValue(mockJsonResponse(200, { ok: true }));
      vi.stubGlobal('fetch', fetchMock);
      const api = createApi(async () => 'jwt-123');

      const res = await api.get<{ ok: boolean }>('/admin/products');

      expect(res).toEqual({ ok: true });
      expect(fetchMock).toHaveBeenCalledWith(`${PUBLIC_API_URL}/admin/products`, {
        method: 'GET',
        headers: { Authorization: 'Bearer jwt-123' },
        body: undefined,
      });
    });

    it('omits Authorization header when getToken returns null', async () => {
      const fetchMock = vi.fn().mockResolvedValue(mockJsonResponse(200, { ok: true }));
      vi.stubGlobal('fetch', fetchMock);
      const api = createApi(async () => null);

      await api.get('/admin/products');

      expect(fetchMock).toHaveBeenCalledWith(`${PUBLIC_API_URL}/admin/products`, {
        method: 'GET',
        headers: {},
        body: undefined,
      });
    });

    it('sends Content-Type application/json and serialized body for post, patch, and put', async () => {
      const fetchMock = vi.fn().mockImplementation(async () => mockJsonResponse(200, { saved: true }));
      vi.stubGlobal('fetch', fetchMock);
      const api = createApi(async () => 'tok');

      await api.post('/admin/products', { name: 'Mesa' });
      expect(fetchMock).toHaveBeenNthCalledWith(1, `${PUBLIC_API_URL}/admin/products`, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer tok',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: 'Mesa' }),
      });

      await api.patch('/admin/products/1', { featured: true });
      expect(fetchMock).toHaveBeenNthCalledWith(2, `${PUBLIC_API_URL}/admin/products/1`, {
        method: 'PATCH',
        headers: {
          Authorization: 'Bearer tok',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ featured: true }),
      });

      await api.put('/admin/settings', { storeName: 'CVA' });
      expect(fetchMock).toHaveBeenNthCalledWith(3, `${PUBLIC_API_URL}/admin/settings`, {
        method: 'PUT',
        headers: {
          Authorization: 'Bearer tok',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ storeName: 'CVA' }),
      });
    });

    it('handles 204 No Content by returning undefined', async () => {
      const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
      vi.stubGlobal('fetch', fetchMock);
      const api = createApi(async () => 'tok');

      const res = await api.del('/admin/products/1');

      expect(res).toBeUndefined();
      expect(fetchMock).toHaveBeenCalledWith(`${PUBLIC_API_URL}/admin/products/1`, {
        method: 'DELETE',
        headers: { Authorization: 'Bearer tok' },
        body: undefined,
      });
    });

    it('throws ApiError with status, message, and details when response is not ok', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          mockJsonResponse(400, {
            message: 'Validación fallida',
            details: ['El título es obligatorio'],
          }),
        ),
      );
      const api = createApi(async () => 'tok');

      await expect(api.post('/admin/products', {})).rejects.toMatchObject({
        status: 400,
        message: 'Validación fallida',
        details: ['El título es obligatorio'],
        full: 'Validación fallida: El título es obligatorio',
      });
    });

    it('throws ApiError with status 0 when fetch rejects', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('NetworkError')));
      const api = createApi(async () => 'tok');

      await expect(api.get('/admin/products')).rejects.toMatchObject({
        status: 0,
      });
    });

    it('upload requests a signed ticket, uploads Blob via XMLHttpRequest with headers and progress, and returns ticket.key', async () => {
      const ticket = {
        method: 'PUT',
        uploadUrl: 'https://storage.example.com/upload/signed-url',
        headers: { 'x-amz-acl': 'public-read', 'Content-Type': 'image/webp' },
        key: 'products/mesa-roble.webp',
      };
      const fetchMock = vi.fn().mockResolvedValue(mockJsonResponse(200, ticket));
      vi.stubGlobal('fetch', fetchMock);

      const openMock = vi.fn();
      const setRequestHeaderMock = vi.fn();
      const sendMock = vi.fn();

      class MockXMLHttpRequest {
        status = 200;
        upload: { onprogress: ((event: ProgressEvent) => void) | null } = { onprogress: null };
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;

        open = openMock;
        setRequestHeader = setRequestHeaderMock;
        send = (body: unknown) => {
          sendMock(body);
          this.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 } as ProgressEvent);
          this.upload.onprogress?.({ lengthComputable: false, loaded: 75, total: 0 } as ProgressEvent);
          this.upload.onprogress?.({ lengthComputable: true, loaded: 100, total: 100 } as ProgressEvent);
          this.onload?.();
        };
      }

      vi.stubGlobal('XMLHttpRequest', MockXMLHttpRequest);

      const api = createApi(async () => 'tok');
      const file = new Blob(['fake-image-bytes'], { type: 'image/webp' });
      const onProgress = vi.fn();

      const key = await api.upload('/admin/uploads/ticket', file, { folder: 'products' }, onProgress);

      expect(fetchMock).toHaveBeenCalledWith(`${PUBLIC_API_URL}/admin/uploads/ticket`, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer tok',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contentType: 'image/webp',
          sizeBytes: file.size,
          folder: 'products',
        }),
      });
      expect(openMock).toHaveBeenCalledWith('PUT', ticket.uploadUrl);
      expect(setRequestHeaderMock).toHaveBeenCalledWith('x-amz-acl', 'public-read');
      expect(setRequestHeaderMock).toHaveBeenCalledWith('Content-Type', 'image/webp');
      expect(sendMock).toHaveBeenCalledWith(file);
      expect(onProgress).toHaveBeenCalledTimes(2);
      expect(onProgress).toHaveBeenNthCalledWith(1, 0.5);
      expect(onProgress).toHaveBeenNthCalledWith(2, 1);
      expect(key).toBe('products/mesa-roble.webp');
    });
  });
});
