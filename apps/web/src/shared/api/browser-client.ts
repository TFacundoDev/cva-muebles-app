import type { ApiErrorBody, UploadTicketDto } from '@cva/shared';
import { PUBLIC_API_URL } from '@/shared/config/env';

// Browser API client (owner panel and photo uploads).
// Attaches the session token to each request.

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details: string[] = [],
  ) {
    super(message);
  }

  /** User-ready message: includes validation details when present. */
  get full(): string {
    return this.details.length ? `${this.message}: ${this.details.join('; ')}` : this.message;
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.full;
  if (error instanceof Error) return error.message;
  return 'Ocurrió un error inesperado';
}

export interface Api {
  get<T>(path: string): Promise<T>;
  post<T>(path: string, body?: unknown): Promise<T>;
  patch<T>(path: string, body: unknown): Promise<T>;
  put<T>(path: string, body: unknown): Promise<T>;
  del<T = void>(path: string): Promise<T>;
  /** Uploads a file in two steps: requests a signed URL and uploads directly to storage. */
  upload(
    ticketPath: string,
    file: Blob,
    extra?: Record<string, unknown>,
    onProgress?: (fraction: number) => void,
  ): Promise<string>;
}

export function createApi(getToken: () => Promise<string | null>): Api {
  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const token = await getToken();
    let response: Response;
    try {
      response = await fetch(`${PUBLIC_API_URL}${path}`, {
        method,
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new ApiError(0, 'No se pudo conectar con el servidor. Revisá tu conexión');
    }
    if (response.status === 204) return undefined as T;
    const data = (await response.json().catch(() => null)) as (T & Partial<ApiErrorBody>) | null;
    if (!response.ok) {
      throw new ApiError(response.status, data?.message ?? `Error ${response.status}`, data?.details);
    }
    return data as T;
  }

  return {
    get: (path) => request('GET', path),
    post: (path, body) => request('POST', path, body ?? {}),
    patch: (path, body) => request('PATCH', path, body),
    put: (path, body) => request('PUT', path, body),
    del: (path) => request('DELETE', path),

    async upload(ticketPath, file, extra = {}, onProgress) {
      const ticket = await request<UploadTicketDto>('POST', ticketPath, {
        contentType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        ...extra,
      });
      await putWithProgress(ticket, file, onProgress);
      return ticket.key;
    },
  };
}

/** fetch does not report upload progress; XMLHttpRequest does. */
function putWithProgress(
  ticket: UploadTicketDto,
  file: Blob,
  onProgress?: (fraction: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(ticket.method, ticket.uploadUrl);
    for (const [name, value] of Object.entries(ticket.headers)) xhr.setRequestHeader(name, value);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total);
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new ApiError(xhr.status, 'No se pudo subir el archivo. Probá de nuevo'));
    xhr.onerror = () => reject(new ApiError(0, 'Se cortó la subida. Revisá tu conexión'));
    xhr.send(file);
  });
}
