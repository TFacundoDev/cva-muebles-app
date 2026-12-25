# ADR-0007: Low-cost hosting topology with standby fallbacks and logical backups

- **Status:** Accepted
- **Date:** 2026-12-23

## Context

CVA Muebles is a small family furniture business with a strict target budget (~US$4/month plus domain). Most components must fit within free tiers, while avoiding single-vendor lock-in—particularly because Vercel's Hobby plan is restricted to non-commercial use.

Additionally, Supabase Free pauses inactive projects after a period of inactivity and does not include automated point-in-time recovery.

## Decision

1. **Primary deployment stack (~US$4/month):**
   - **Web:** Vercel (`apps/web/vercel.json`)
   - **API:** Fly.io (always-on 512 MB Docker container, `fly.toml`, `RUN_JOBS=true`)
   - **Database & Auth:** Supabase Free (PostgreSQL + Google OAuth)
   - **Object Storage & DNS:** Cloudflare R2 + Cloudflare DNS on a custom domain from day one (so CORS and OAuth redirect URLs do not change if hosts switch).
2. **Pre-configured Plan B fallbacks:**
   - **Web fallback:** Netlify (`netlify.toml`), deployed from the same repository so DNS can be switched immediately if Vercel Hobby is restricted or unavailable.
   - **API fallback:** Render free tier (`render.yaml`, same Docker image with `RUN_JOBS=false`). Because the API is stateless, Fly and Render can coexist safely.
3. **Scheduled maintenance jobs (`RUN_JOBS=true` on Fly):**
   - Periodic database ping every 3 days to prevent Supabase Free from pausing the project.
   - Weekly logical backup exporting all tables in `BACKUP_TABLES` to a gzip-compressed JSON file in the private R2 bucket (retaining the last 8 backups), restorable via `pnpm db:restore <file.json.gz>`. Automated tests ensure every new table is registered in `BACKUP_TABLES`.

## Consequences

### Positive
- Predictable ~US$4/month operating cost with zero-cost standby failover options.
- Custom domain via Cloudflare decouples OAuth and CORS configuration from hosting providers.
- Portable, version-independent logical backups that can restore into any empty PostgreSQL instance with migrations applied.

### Negative / Trade-offs
- Explicitly accepts the commercial-use policy risk on Vercel Hobby (mitigated by keeping Netlify ready).
- Logical JSON backups do not include R2 binary assets or Supabase Auth accounts; restoring a deleted product brings back its DB record without deleted R2 files.
- Retaining up to 8 backups means restoring an older backup could temporarily re-introduce a previously deleted user's store data.

## Alternatives Considered

- **Paid tiers everywhere (Vercel Pro + Supabase Pro):** Rejected due to monthly cost (~US$45+/month) being disproportionate for a single-store showroom.
- **`pg_dump` backups:** Rejected in favor of application-level JSON-gzip exports to avoid PostgreSQL client version mismatches inside the slim API container and to keep backup/restore testable in unit tests.
