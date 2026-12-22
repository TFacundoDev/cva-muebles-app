import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/shared/config/env';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api', '/ingresar'] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
