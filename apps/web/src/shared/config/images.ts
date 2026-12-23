import type { NextConfig } from 'next';

type ImagesConfig = NonNullable<NextConfig['images']>;
type RemotePattern = Exclude<NonNullable<ImagesConfig['remotePatterns']>[number], URL>;
type Env = Record<string, string | undefined>;

// "api" es el nombre del servicio dentro de docker-compose.
const LOCAL_HOSTS = ['localhost', '127.0.0.1', 'api'];

/** Esta máquina o la red de casa/taller (para probar desde el celular). */
function isLocal({ hostname }: URL): boolean {
  return LOCAL_HOSTS.includes(hostname) || /^(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))\.[\d.]+$/.test(hostname);
}

function parseUrl(name: string, value: string): URL {
  const url = URL.canParse(value) ? new URL(value) : null;
  if (!url || !/^https?:$/.test(url.protocol)) {
    throw new Error(`${name} tiene que ser una URL completa, con https:// (ahora vale "${value}").`);
  }
  return url;
}

/** Solo archivos de esa dirección, y sin "?...": cada variante contaría como otra imagen a optimizar. */
function allow(url: URL, folder = ''): RemotePattern {
  return {
    protocol: url.protocol === 'https:' ? 'https' : 'http',
    hostname: url.hostname,
    port: url.port,
    pathname: `${url.pathname.replace(/\/$/, '')}${folder}/**`,
    search: '',
  };
}

/**
 * De dónde puede tomar fotos el optimizador de imágenes de Next. Es un servicio
 * público (/_next/image?url=...): si aceptara cualquier dominio, un tercero
 * podría gastar la cuota del hosting con sus propias imágenes.
 *
 * - NEXT_PUBLIC_FILES_URL: dominio público de los archivos (el R2_PUBLIC_URL de la API).
 * - NEXT_PUBLIC_API_URL: con STORAGE_DRIVER=local los archivos salen de la API, en /files.
 * - API_URL: la API vista desde el servidor de Next, si es otra (docker-compose).
 */
export function buildImagesConfig(env: Env): ImagesConfig {
  const api = parseUrl('NEXT_PUBLIC_API_URL', env.NEXT_PUBLIC_API_URL || 'http://localhost:3001');
  const files = env.NEXT_PUBLIC_FILES_URL ? parseUrl('NEXT_PUBLIC_FILES_URL', env.NEXT_PUBLIC_FILES_URL) : null;

  // En desarrollo las fotos no se optimizan, así que no hace falta exigirla.
  const production = env.NEXT_PUBLIC_AUTH_MODE === 'supabase' || !isLocal(api);
  if (production && !files && env.NODE_ENV !== 'development') {
    throw new Error(
      'Falta NEXT_PUBLIC_FILES_URL: sin ella no se vería ninguna foto de la tienda. ' +
        'Poné el dominio público de los archivos (el mismo valor que R2_PUBLIC_URL en la API). ' +
        'Si la API guarda los archivos en su disco (STORAGE_DRIVER=local), repetí la URL de la API.',
    );
  }

  // Dentro de Docker, "localhost" es el propio contenedor: el servidor de Next no
  // llega a las fotos, pero el navegador sí. Se sirven directo, sin optimizar.
  const unreachable = !!env.API_URL && isLocal(api) && parseUrl('API_URL', env.API_URL).hostname !== api.hostname;

  const local = [api, ...(files ? [files] : [])].some(isLocal);
  const remotePatterns = [allow(api, '/files')];
  if (files) remotePatterns.push(allow(files));
  if (local) remotePatterns.push(...LOCAL_HOSTS.map((hostname): RemotePattern => ({ protocol: 'http', hostname })));

  return {
    unoptimized: env.NODE_ENV === 'development' || unreachable,
    // Next bloquea las IP privadas; solo se habilitan si los archivos están en una.
    dangerouslyAllowLocalIP: local,
    remotePatterns,
  };
}
