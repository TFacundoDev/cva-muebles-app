import { Global, Injectable, Logger, Module } from '@nestjs/common';
import type { CacheTag } from '@cva/shared';
import { AppConfig } from '../../config/app-config.js';

/**
 * Notifies the web frontend (Next.js) to revalidate pages that use specific tags.
 * Keeps the storefront cached and fast, while owner edits appear by the
 * second visit (the first visit triggers background regeneration).
 */
@Injectable()
export class WebCacheService {
  private readonly logger = new Logger(WebCacheService.name);

  constructor(private readonly config: AppConfig) {}

  /** Fire-and-forget: if the web frontend is unreachable, stale data refreshes when cache TTL expires. */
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
