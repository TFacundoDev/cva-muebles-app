# ADR-0006: Resilient storefront caching with on-demand revalidation

- **Status:** Accepted
- **Date:** 2026-12-23

## Context

The public storefront (`apps/web`, Next.js 16 App Router) reads catalog, gallery, and store settings from `apps/api`. Because the API runs as a single 512 MB container, a brief API restart, deploy, or outage should not break the public showroom or leave visitors staring at an infinite loading spinner.

## Decision

1. **Cached public pages with stale-while-revalidate semantics:** Public storefront data is cached (5-minute window, with stale fallback up to 24 hours).
2. **On-demand revalidation (`POST /api/revalidate`):** Whenever the owner mutates catalog, gallery, or store settings, `apps/api` (`WebCacheService`) notifies every configured frontend URL in `WEB_URLS` using a shared `REVALIDATE_SECRET`. It repeats the notification 10 seconds later: a page being generated during the first one can store the previous data right after it, and would otherwise look fresh until the time-based revalidation.
3. **Read timeout (8 seconds):** Server-side fetches from `apps/web` to `apps/api` enforce an 8-second timeout so a hanging API falls back to the last known good cached version instead of blocking page renders.

## Consequences

### Positive
- The storefront stays online and fast even during API restarts or brief outages.
- Low load on the single API container and Supabase Free PostgreSQL instance.
- Multi-origin `WEB_URLS` support allows revalidating both the primary (Vercel) and standby (Netlify) deployments simultaneously.

### Negative / Trade-offs
- **Eventual consistency on first visit after an edit:** The first visitor to a page after an admin change may still see the previous cached version while Next.js regenerates it in the background; the subsequent visit sees the updated data.
- Requires keeping `REVALIDATE_SECRET` synchronized between `apps/api` and `apps/web` (enforced at startup in production).

## Alternatives Considered

- **Fully dynamic SSR (`cache: 'no-store'`) on every request:** Rejected because any API hiccup would immediately take down the public storefront and increase database load.
- **Static build-time generation only:** Rejected because every catalog or gallery update would require a full frontend rebuild and redeploy.
