import type { CacheTag, Paginated } from '@cva/shared';
import { SERVER_API_URL } from '@/shared/config/env';

// Lecturas de la API desde el servidor de Next, para la tienda pública.
//
// Cada respuesta queda en caché con una etiqueta. Cuando el dueño cambia algo,
// la API llama a /api/revalidate con esa etiqueta y la próxima visita ya ve
// el dato nuevo. Si ese aviso se pierde, la caché igual vence a los 5 minutos.
export const REVALIDATE_SECONDS = 300;

export class ApiDownError extends Error {}

export async function read<T>(path: string, tags: CacheTag[]): Promise<T | null> {
  let response: Response;
  try {
    response = await fetch(`${SERVER_API_URL}${path}`, {
      next: { revalidate: REVALIDATE_SECONDS, tags },
    });
  } catch {
    throw new ApiDownError(`La API no responde (${path})`);
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new ApiDownError(`La API respondió ${response.status} (${path})`);
  return (await response.json()) as T;
}

/** Para listas: si la API está caída se muestra la página vacía en vez de romperla. */
export async function readOr<T>(path: string, tags: CacheTag[], fallback: T): Promise<T> {
  try {
    return (await read<T>(path, tags)) ?? fallback;
  } catch (error) {
    console.error((error as Error).message);
    return fallback;
  }
}

export function toQuery(params: Record<string, string | number | boolean | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '' && value !== false) query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : '';
}

export const emptyPage = <T>(): Paginated<T> => ({ items: [], total: 0, page: 1, pageSize: 24 });
