import { Global, Injectable, Logger, Module } from '@nestjs/common';
import type { CacheTag } from '@cva/shared';
import { AppConfig } from '../../config/app-config.js';

/**
 * Triggers on-demand cache revalidation on configured web frontends.
 *
 * @remarks
 * Keeps storefront responses cached while ensuring owner edits appear promptly.
 */
@Injectable()
export class WebCacheService {
  private readonly logger = new Logger(WebCacheService.name);

  constructor(private readonly config: AppConfig) {}

  /**
   * Sends a fire-and-forget revalidation request for the given cache tags.
   *
   * @remarks
   * If `REVALIDATE_SECRET` is unset or a frontend is unreachable, stale entries
   * expire naturally via their cache TTL.
   *
   * @param tags - Cache tags to invalidate across configured `WEB_URLS`.
   */
  revalidate(...tags: CacheTag[]): void {
    const { WEB_URLS, REVALIDATE_SECRET } = this.config.env;
    if (!REVALIDATE_SECRET) return;
    for (const base of WEB_URLS) {
      fetch(`${base.replace(/\/$/, '')}/api/revalidate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-revalidate-secret': REVALIDATE_SECRET },
        body: JSON.stringify({ tags }),
        signal: AbortSignal.timeout(5000),
      })
        .then((res) => {
          if (!res.ok) this.logger.warn(`La web ${base} respondió ${res.status} al regenerar`);
        })
        .catch((error: Error) => {
          this.logger.warn(`No se pudo avisar a ${base}: ${error.message}`);
        });
    }
  }
}

@Global()
@Module({ providers: [WebCacheService], exports: [WebCacheService] })
export class WebCacheModule {}
