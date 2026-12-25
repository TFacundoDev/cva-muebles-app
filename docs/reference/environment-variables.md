# Environment Variables Reference

All API variables are validated at startup in `apps/api/src/config/app-config.ts` using Zod. In production (`NODE_ENV=production`), the API refuses to start if security-critical variables are missing or left in `dev` mode.

## API (`apps/api/.env`)

| Variable | Required in Prod | Default (Dev) | Description |
|---|---|---|---|
| `NODE_ENV` | Yes | `development` | `development`, `production`, or `test` |
| `PORT` | No | `3001` | HTTP listen port |
| `PUBLIC_API_URL` | Yes | `http://localhost:3001` | Public base URL of the API (used to build local storage URLs) |
| `DATABASE_URL` | Yes | Local Postgres (`:5433`) | PostgreSQL connection string (Supabase Transaction Pooler `:6543` in prod) |
| `DIRECT_URL` | Yes (Supabase) | — | Direct PostgreSQL connection for Prisma migrations (Session Pooler `:5432`) |
| `DATABASE_SSL` | Yes (`true`) | `false` | Enables SSL for PostgreSQL connections |
| `CORS_ORIGINS` | Yes | `http://localhost:3000` | Comma-separated storefront origins allowed to call the API |
| `WEB_URLS` | Yes | `http://localhost:3000` | Comma-separated frontend URLs notified on cache revalidation |
| `REVALIDATE_SECRET` | Yes | `secreto-local` | Shared secret for `POST /api/revalidate` (cannot be example value in prod) |
| `AUTH_MODE` | Yes (`supabase`) | `dev` | `supabase` in production; `dev` enables passwordless local testing |
| `SUPABASE_URL` | Yes | — | Supabase project URL (`https://<ref>.supabase.co`) |
| `SUPABASE_JWT_SECRET` | Legacy only | — | Only needed for legacy HS256 Supabase projects |
| `OWNER_EMAILS` | Yes | `dueno@cva.test` | Comma-separated Google emails granted the `owner` admin role |
| `STORAGE_DRIVER` | Yes (`r2`) | `local` | `r2` for Cloudflare R2; `local` writes to `STORAGE_LOCAL_DIR` |
| `STORAGE_LOCAL_DIR` | Dev only | `./storage` | Local directory for uploaded files in dev mode |
| `UPLOAD_SIGNING_SECRET` | Dev only | `dev-secret-cambiar` | HMAC secret for local dev presigned upload URLs |
| `R2_ACCOUNT_ID` | Yes (`r2`) | — | Cloudflare account ID |
| `R2_ACCESS_KEY_ID` | Yes (`r2`) | — | R2 API token access key |
| `R2_SECRET_ACCESS_KEY` | Yes (`r2`) | — | R2 API token secret key |
| `R2_BUCKET` | Yes (`r2`) | — | Public bucket for published photos, models, and temporary `uploads/` |
| `R2_PUBLIC_URL` | Yes (`r2`) | — | Public custom domain serving `R2_BUCKET` |
| `R2_BACKUP_BUCKET` | Yes (`r2`) | — | Private bucket (must differ from `R2_BUCKET`) for `backups/` and `private/` |
| `RUN_JOBS` | Primary only | `false` | `true` on Fly.io primary (DB ping + weekly backup); `false` on standby |
| `AI_PROVIDER` | No | `none` | `none` or `meshy` (optional AI 3D model generation) |
| `MESHY_API_KEY` | If `meshy` | — | API key for Meshy 3D generation |

## Web (`apps/web/.env.local`)

| Variable | Required in Prod | Default (Dev) | Description |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | Yes | `http://localhost:3001` | Public URL of `apps/api` |
| `NEXT_PUBLIC_FILES_URL` | Yes | — | Must match `R2_PUBLIC_URL`; required for Next.js image optimization in prod |
| `NEXT_PUBLIC_SITE_URL` | Yes | `http://localhost:3000` | Public storefront domain (used in WhatsApp links and metadata) |
| `REVALIDATE_SECRET` | Yes | `secreto-local` | Must match `REVALIDATE_SECRET` on the API |
| `NEXT_PUBLIC_AUTH_MODE` | Yes (`supabase`) | `dev` | `supabase` in production; `dev` for passwordless local testing |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | — | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | — | Public (`anon`/`publishable`) Supabase key |
