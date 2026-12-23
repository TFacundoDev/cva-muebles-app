import { CACHE_TAGS } from '@cva/shared';
import { revalidateTag } from 'next/cache';
import { type NextRequest, NextResponse } from 'next/server';

const KNOWN_TAGS = new Set<string>(Object.values(CACHE_TAGS));

/**
 * Hasta cuándo se puede servir la copia anterior después de un cambio del dueño: un día.
 * Sin este tope, una página poco visitada podría mostrar semanas después un mueble oculto.
 */
const STALE_SECONDS = 24 * 60 * 60;

/**
 * La API llama acá cuando el dueño cambia algo, para que la tienda se regenere
 * sin esperar a que venza la caché. Va protegido con un secreto
 * compartido (REVALIDATE_SECRET, el mismo valor en la web y en la API).
 */
export async function POST(request: NextRequest) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || request.headers.get('x-revalidate-secret') !== secret) {
    return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as { tags?: unknown } | null;
  const tags = Array.isArray(body?.tags) ? body.tags.filter((tag): tag is string => KNOWN_TAGS.has(tag)) : [];
  // La próxima visita recibe la copia anterior y dispara la regeneración; la siguiente ya ve el
  // cambio. Con expire: 0 la copia se descarta, y si la API está caída no queda nada para mostrar.
  for (const tag of tags) revalidateTag(tag, { expire: STALE_SECONDS });
  return NextResponse.json({ revalidated: tags });
}
