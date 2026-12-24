import type { CacheTag } from '@cva/shared';
import { connection } from 'next/server';
import { cache } from 'react';
import { SERVER_API_URL } from '@/shared/config/env';

// Lecturas de la API desde el servidor de Next, para la tienda pública.
//
// Cada respuesta queda en caché con una etiqueta. Cuando el dueño cambia algo,
// la API llama a /api/revalidate con esa etiqueta: la próxima visita dispara la
// regeneración y la siguiente ya ve el dato nuevo. Si ese aviso se pierde, la
// caché igual vence a los 5 minutos.
//
// Si la API está caída, la lectura falla (nunca se inventa una lista vacía):
// así Next descarta esa regeneración y sigue sirviendo la última versión buena.
export const REVALIDATE_SECONDS = 300;

// Si la API queda colgada sin contestar, la página no puede esperar para siempre:
// pasado este tiempo la lectura se corta y se trata igual que una API caída.
export const API_TIMEOUT_MS = 8000;

export class ApiDownError extends Error {}

/**
 * Corta la lectura cuando la API falla. `connection()` va antes del error para
 * que nada armado sin datos quede guardado como página estática:
 * - en `next build` sin API, la página pasa a generarse en cada visita;
 * - al regenerar una página ya publicada, Next conserva la anterior;
 * - en una visita común no hace nada, y el error llega a quien leyó.
 */
async function failRead(message: string): Promise<never> {
  console.error(message);
  await connection();
  throw new ApiDownError(message);
}

// Con `signal`, fetch ya no junta las lecturas repetidas de una misma visita (el
// layout y la página piden lo mismo); `cache` lo repone. Las etiquetas van como
// texto porque `cache` compara los argumentos por identidad.
const request = cache(async (path: string, tags: string) => {
  const response = await fetch(`${SERVER_API_URL}${path}`, {
    next: { revalidate: REVALIDATE_SECONDS, tags: tags.split(',') },
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
  });
  // El cuerpo se lee acá adentro: también puede quedar colgado a mitad de camino.
  return { status: response.status, ok: response.ok, body: response.ok ? await response.json() : null };
});

/** Devuelve null si la API responde 404. Si no responde o falla, lanza ApiDownError. */
export async function read<T>(path: string, tags: CacheTag[]): Promise<T | null> {
  let response: Awaited<ReturnType<typeof request>>;
  try {
    response = await request(path, tags.join(','));
  } catch {
    return failRead(`La API no responde (${path})`);
  }
  if (response.status === 404) return null;
  if (!response.ok) return failRead(`La API respondió ${response.status} (${path})`);
  return response.body as T;
}

/** Para lo que siempre existe (listas, ajustes): ahí un 404 también es una falla, no "no hay nada". */
export async function readExisting<T>(path: string, tags: CacheTag[]): Promise<T> {
  return (await read<T>(path, tags)) ?? failRead(`La API respondió 404 (${path})`);
}

/** Solo para datos accesorios: si la API está caída y no hay copia guardada, usa `fallback`. */
export async function orWhenDown<T>(data: Promise<T>, fallback: T): Promise<T> {
  try {
    return await data;
  } catch (error) {
    // Los errores internos de Next (los que frenan una página estática) tienen que seguir de largo.
    if (error instanceof ApiDownError) return fallback;
    throw error;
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
