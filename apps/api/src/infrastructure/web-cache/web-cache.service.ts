import { Global, Injectable, Logger, Module } from '@nestjs/common';
import type { CacheTag } from '@cva/shared';
import { AppConfig } from '../../config/app-config.js';

/**
 * Wait before repeating a signal. Longer than the 8 s the web allows an API read (`API_TIMEOUT_MS`),
 * so reads that were in progress at the first signal have finished.
 */
const REPEAT_MS = 10_000;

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
   * The signal is sent twice. A page being generated during the first one can save the previous
   * data right after it, and the web would treat that copy as fresh until its TTL ends.
   *
   * If `REVALIDATE_SECRET` is unset or a frontend is unreachable, stale entries
   * expire naturally via their cache TTL.
   *
   * @param tags - Cache tags to invalidate across configured `WEB_URLS`.
   */
  revalidate(...tags: CacheTag[]): void {
    if (!this.config.env.REVALIDATE_SECRET) return;
    this.notify(tags);
    // Does not keep the process alive: at worst, the TTL applies.
    setTimeout(() => this.notify(tags), REPEAT_MS).unref();
  }

  private notify(tags: CacheTag[]): void {
    const { WEB_URLS, REVALIDATE_SECRET } = this.config.env;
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
