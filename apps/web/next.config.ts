import type { NextConfig } from 'next';
import { buildImagesConfig } from './src/shared/config/images';

// Development only: Next 16 blocks hydration and HMR for hosts other than localhost.
// When testing from a phone over the local network, also allow the NEXT_PUBLIC_SITE_URL host.
const allowedDevOrigins = (() => {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl || !URL.canParse(siteUrl)) return undefined;
  const { hostname } = new URL(siteUrl);
  return hostname === 'localhost' || hostname === '127.0.0.1' ? undefined : [hostname];
})();

const nextConfig: NextConfig = {
  // El paquete compartido se compila aparte (packages/shared/dist).
  transpilePackages: ['@cva/shared'],
  allowedDevOrigins,
  images: buildImagesConfig(process.env),
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
