# Deployment, Failover, and Backups

CVA Muebles is designed to run for ~US$4/month (Fly.io 512 MB API container) plus domain cost, with zero-cost standby fallbacks. See [ADR-0007](../adr/0007-low-cost-hosting-with-active-fallbacks.md) for the rationale.

## Deployment Order

Deploy services in this exact order—each step produces values required by the next, and **the API must be live before the web build runs**:

1. **Supabase (PostgreSQL + Google OAuth)**
   - Copy *Transaction pooler* (port `6543`) for `DATABASE_URL` and *Session pooler* (port `5432`) for `DIRECT_URL`.
   - Enable **Google** as the sole auth provider, keep *Confirm email* on, and disable the public Data API.
   - Set *Site URL* to `https://yourdomain.com.ar` and add `https://yourdomain.com.ar/**` (plus the Netlify fallback URL) to *Redirect URLs*.
2. **Cloudflare R2 (Two Buckets)**
   - **Public bucket (`R2_BUCKET`):** attach custom domain `archivos.yourdomain.com.ar` (`R2_PUBLIC_URL`), add a 1–2 day lifecycle rule **only** on `uploads/`, and apply the CORS policy (`GET`, `PUT`, `HEAD` from your storefront origin).
   - **Private bucket (`R2_BACKUP_BUCKET`):** no public domain, no `r2.dev`, no lifecycle rule on `private/`. Stores `backups/` and unapproved gallery photos (`private/`).
3. **API on Fly.io (`fly.toml`)**
   - Set secrets via `fly secrets set` (see [Environment Variables](../reference/environment-variables.md)) and run `fly deploy`.
   - Migrations run automatically on container startup. `RUN_JOBS=true` runs a DB keep-alive ping every 3 days and a weekly backup to the private bucket.
4. **Web on Vercel (`apps/web/vercel.json`)**
   - Set *Root Directory* to `apps/web` and configure all `NEXT_PUBLIC_*` variables plus `REVALIDATE_SECRET`.
   - `NEXT_PUBLIC_FILES_URL` must match `R2_PUBLIC_URL` or production builds fail.
5. **Cloudflare DNS**
   - Point apex/www to Vercel, `api.` to Fly.io, and `archivos.` to R2.

## Plan B Failover

- **Web on Netlify (`netlify.toml`):** Connect the same repo with the same env vars. Add the Netlify URL to `WEB_URLS` and `CORS_ORIGINS` on the API (comma-separated). To fail over, switch the Cloudflare DNS record to Netlify.
- **API on Render (`render.yaml`):** Deploys the same Docker image with `RUN_JOBS=false` so scheduled jobs never run twice. Because the API is stateless, Fly.io and Render can coexist safely.

## Restoring a Database Backup

Backups are gzip-compressed logical JSON exports of all tables in `BACKUP_TABLES` (retaining the latest 8 in `R2_BACKUP_BUCKET/backups/`).

```bash
# 1. Stop the running API and download the .json.gz file from the private R2 bucket.
# 2. Ensure DATABASE_URL (and DATABASE_SSL=true for Supabase) points to a migrated DB.
# 3. Restore inside a single atomic transaction:
pnpm db:restore path/to/backup.json.gz

# To wipe existing rows before restoring:
pnpm db:restore path/to/backup.json.gz --force
```

> **Note:** Backups do not include R2 binary assets or Supabase Auth accounts. Restoring a deleted product recovers its database record without deleted R2 files.
