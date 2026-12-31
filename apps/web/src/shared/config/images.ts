import type { NextConfig } from 'next';

type ImagesConfig = NonNullable<NextConfig['images']>;
type RemotePattern = Exclude<NonNullable<ImagesConfig['remotePatterns']>[number], URL>;
type Env = Record<string, string | undefined>;

// "api" is the service name inside docker-compose.
const LOCAL_HOSTS = ['localhost', '127.0.0.1', 'api'];

/** This machine or the home/workshop LAN (for testing from a phone). */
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

/** Only files at that origin, with no query string: each variant would count as a separate optimized image. */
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
 * Builds the `images` configuration for Next.js's image optimizer.
 *
 * @remarks
 * Accepting arbitrary origins on `/_next/image` would let third parties consume hosting quota,
 * so only the configured API and public file hosts are permitted:
 * - `NEXT_PUBLIC_FILES_URL`: public files domain (matching `R2_PUBLIC_URL` in the API).
 * - `NEXT_PUBLIC_API_URL`: with `STORAGE_DRIVER=local`, files are served under `/files`.
 * - `API_URL`: API origin as seen from the Next.js server when different (e.g. Docker Compose).
 *
 * @param env - Process environment variables record.
 * @returns Next.js `images` configuration object.
 */
export function buildImagesConfig(env: Env): ImagesConfig {
  const api = parseUrl('NEXT_PUBLIC_API_URL', env.NEXT_PUBLIC_API_URL || 'http://localhost:3001');
  const files = env.NEXT_PUBLIC_FILES_URL ? parseUrl('NEXT_PUBLIC_FILES_URL', env.NEXT_PUBLIC_FILES_URL) : null;

  // In development images are not optimized, so requiring it is unnecessary.
  const production = env.NEXT_PUBLIC_AUTH_MODE === 'supabase' || !isLocal(api);
  if (production && !files && env.NODE_ENV !== 'development') {
    throw new Error(
      'Falta NEXT_PUBLIC_FILES_URL: sin ella no se vería ninguna foto de la tienda. ' +
        'Poné el dominio público de los archivos (el mismo valor que R2_PUBLIC_URL en la API). ' +
        'Si la API guarda los archivos en su disco (STORAGE_DRIVER=local), repetí la URL de la API.',
    );
  }

  // Inside Docker, "localhost" refers to the container itself: the Next.js server
  // cannot reach those images, though the browser can. Serve them unoptimized.
  const unreachable = !!env.API_URL && isLocal(api) && parseUrl('API_URL', env.API_URL).hostname !== api.hostname;

  const local = [api, ...(files ? [files] : [])].some(isLocal);
  const remotePatterns = [allow(api, '/files')];
  if (files) remotePatterns.push(allow(files));
  if (local) remotePatterns.push(...LOCAL_HOSTS.map((hostname): RemotePattern => ({ protocol: 'http', hostname })));

  return {
    unoptimized: env.NODE_ENV === 'development' || unreachable,
    // Next.js blocks private IPs; only enable them when files are hosted on one.
    dangerouslyAllowLocalIP: local,
    remotePatterns,
  };
}
