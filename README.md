# CVA Muebles

Wood furniture showroom with product catalog, interactive 3D viewer, augmented reality ("Ver en mi casa"), WhatsApp inquiries, moderated customer photo gallery, and an admin panel for the store owner.

- **Web:** Next.js 16 (App Router) + Tailwind 4 — `apps/web`
- **API:** NestJS 12 + Prisma 7 on PostgreSQL — `apps/api`
- **Shared:** TypeScript types and Zod schemas shared by both — `packages/shared`

Everything is written in TypeScript in a pnpm monorepo. See [docs/README.md](./docs/README.md) for architecture diagrams, guides, reference tables, and [Architecture Decision Records (ADRs)](./docs/adr/README.md).

## Running locally

Requires Node 22.12+, pnpm 10, and Docker (only for the database).

```bash
pnpm bootstrap                                # install deps, build shared package, generate Prisma client
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
docker compose up -d db                       # PostgreSQL on port 5433
pnpm db:migrate                               # apply database migrations
pnpm db:seed                                  # load the workshop's 22 pieces (needs the photo folder, see below)
pnpm dev                                      # web at http://localhost:3000 and API at http://localhost:3001
```

The furniture photos are not in git. `pnpm db:seed` reads them from `cva-muebles-fotos/`, a folder next to the repository with one subfolder per product slug; set `SEED_PHOTOS_DIR` to use another location. A product also gets its 3D model when `tools/muebles-3d/salida/<slug>.glb` exists.

Out of the box, the app runs in **dev mode**: login does not require a password and uploaded files are stored in `apps/api/storage`. No Supabase or Cloudflare account is needed for local development.

| To view | Go to | With email |
|---|---|---|
| Storefront | http://localhost:3000 | — |
| Owner admin panel | http://localhost:3000/admin | `dueno@cva.test` (listed in `OWNER_EMAILS`) |
| Upload a photo as customer | http://localhost:3000/galeria/subir | any other email |

### Docker modes

`docker-compose.yml` sets `name: cva-muebles-next` to isolate containers, networks, and volumes from any other project in Docker Desktop.

| Mode | Command | What starts |
|---|---|---|
| DB only (daily dev) | `docker compose up -d db` + `pnpm dev` | PostgreSQL in Docker; API and web on host |
| DB + API in Docker | `docker compose --profile api up --build` | PostgreSQL and API in Docker (web via `pnpm dev`) |
| Full stack in Docker | `docker compose --profile full up --build` | PostgreSQL, API, and web inside Docker |

If any default port (`5433`, `3001`, `3000`) conflicts with another container, override them via environment variables:

- **PowerShell:** `$env:CVA_DB_PORT=5434; $env:CVA_API_PORT=3002; $env:CVA_WEB_PORT=3003; docker compose --profile full up --build`
- **Bash / zsh:** `CVA_DB_PORT=5434 CVA_API_PORT=3002 CVA_WEB_PORT=3003 docker compose --profile full up --build`

## Commands

| Command | Description |
|---|---|
| `pnpm dev` | Run web, API, and shared package in watch mode |
| `pnpm build` | Build all packages for production |
| `pnpm test` | Run unit tests (shared, API, web, and 3D models) |
| `pnpm typecheck` | Typecheck all workspace packages |
| `pnpm db:migrate` | Apply pending database migrations |
| `pnpm db:seed` | Load the real catalog from `apps/api/prisma/seed-catalog.ts`. `-- --force` deletes every product, category, and gallery photo first |
| `pnpm db:restore <file.json.gz>` | Restore a backup into `DATABASE_URL`. Refuses if data already exists (`--force` clears it first) |

## Testing

| Type | What it proves | Where | Command |
|---|---|---|---|
| Unit | One function, service, hook, or component, with everything else faked | `__tests__/` folder next to the code | `pnpm test` |
| Integration | The compiled API over HTTP with a real PostgreSQL: permissions, queries, files, limits | `apps/api/test/integration/` | `pnpm test:integration` |
| Smoke | The main API flows in one pass, against any running API in dev mode | `apps/api/scripts/smoke.mjs` | `node apps/api/scripts/smoke.mjs` |
| Browser | The web in Chrome with a simulated API: desktop, mobile, and accessibility | `apps/web/e2e/` | `pnpm --filter @cva/web test:e2e` |
| Full stack | Web, API, and PostgreSQL together, nothing simulated | `apps/web/e2e-full/` | `pnpm --filter @cva/web test:e2e:full` |

- **Integration and full stack** need the throwaway database: `docker compose up -d db-test --wait`. For another one, set `TEST_DATABASE_URL`. **These tests empty the database**, so they only accept a local one whose name ends in `_test`.
- **Browser and full stack** need Google Chrome and a prior `pnpm build:web` with `NEXT_PUBLIC_AUTH_MODE=dev`. Full stack also needs `pnpm build:api` and port 3001 free.
- **Shared mocks** for web unit tests live in `apps/web/src/test/`. Check there before writing a new one.
- **Coverage:** `pnpm test:ci` fails if it drops below the floor set in each `vitest.config`. The HTML report is in `apps/*/coverage/`.

## Architecture

A **hybrid architecture** in three levels, each solving a distinct concern (see [ADR-0001](./docs/adr/0001-hybrid-modular-architecture.md)):

1. **Feature modules** (`apps/api/src/modules`): `products`, `categories`, `gallery`, `models3d`, `media`, `users`, `favorites`, `auth`, `account`, and `store`. One module never reads another module's tables directly—it calls its service.
2. **Layers inside each module:** `controller → service → repository`. Controllers know nothing about the database; services know nothing about HTTP; repositories are the only layer using Prisma.
3. **Ports and adapters only at external boundaries.** Services depend on an abstract class (the port), and `.env` selects which adapter is wired:

| Port | Purpose | Adapters |
|---|---|---|
| `FileStorage` | Store photos and 3D models | Cloudflare R2, local disk |
| `TokenVerifier` | Validate login tokens | Supabase Auth, dev mode |
| `ModelSource` | 3D model origin | Uploaded file (custom, scan, procedural), AI from photos |
| `AiModelProvider` | AI 3D model generation | Meshy, disabled |

The database intentionally has no port: PostgreSQL + Prisma is fixed, so Prisma is used directly in repositories.

Acyclic module dependencies: `gallery, favorites → products → categories, media, models3d → media`.

```
apps/
├── api/
│   ├── prisma/                 schema, migrations, seed, and restore script
│   ├── scripts/smoke.mjs       end-to-end smoke test
│   └── src/
│       ├── modules/            feature modules (controller, service, repository)
│       ├── infrastructure/     database, storage, scheduled jobs, web cache revalidation
│       ├── common/             validation pipes and exception filter
│       └── config/             .env loading and Zod validation
└── web/
    └── src/
        ├── app/                routes: (tienda) for storefront and admin for owner panel
        ├── modules/            feature modules (account, admin, auth, catalog, gallery, store)
        └── shared/             API clients, auth context, favorites, and reusable UI
packages/shared/                shared types, Zod schemas, constants, and utilities
docs/adr/                       Architecture Decision Records
```

### How key subsystems work

- **File uploads.** The browser requests a 10-minute presigned URL from the API, uploads directly to storage, and then notifies the API. The API validates the file, converts photos to WebP (stripping EXIF/GPS metadata), and saves them to their final path. Large files never stream through the API.
- **3D models.** Any source ends up as a `.glb` that the API processes: validates, places on the floor, scales to the product's real height, compresses textures (JPEG 1024 px, keeping PNG for transparency/normals), and applies Draco compression. Status transitions from pending → processing → ready/error. If a replacement fails, the previous published model stays live.
- **Storefront cache.** Public pages are cached for 5 minutes. When the owner updates data, the API notifies the web (`/api/revalidate`): the first visitor after an edit may still see the previous version (up to 24 h max) while the next sees the update. If the API goes down, the storefront keeps serving the last known good version.
- **Gallery.** Customer photos start as pending in the private bucket and move to the public bucket only when approved by the owner. Limit of 5 pending photos per user.
- **Roles.** Anyone listed in `OWNER_EMAILS` on the API is an `owner`; everyone else is a `customer`. Only Google accounts are accepted.
- **Database security.** All tables have PostgreSQL RLS enabled with zero public policies: Supabase's public Data API returns nothing, while our API works because it connects as table owner. Every new table must include `ALTER TABLE "..." ENABLE ROW LEVEL SECURITY;` in its migration (enforced by automated tests).

### Continuous Integration

Every push or PR to `main` and `develop` runs four jobs in parallel:

- **verify:** linter, typecheck, and unit tests with a coverage floor (uploads the `coverage` artifact).
- **api-e2e:** applies migrations to a fresh PostgreSQL 16 instance, verifies `prisma migrate diff` matches `schema.prisma`, then runs the integration tests and `smoke.mjs`.
- **web-e2e:** production builds, browser tests, and full-stack tests (uploads `playwright-report` on failure).
- **audit:** fails on high or critical vulnerabilities in production dependencies.

### Restoring a backup

1. Download the `.json.gz` file from the private bucket and stop the API. On a fresh machine, copy `apps/api/.env.example` to `apps/api/.env` first.
2. Point `DATABASE_URL` to the target database (with `DATABASE_SSL=true` for Supabase). Migrations must already be applied.
3. From the repo root, run `pnpm db:restore path/to/file.json.gz` and review the printed target.

Restore runs in a single transaction (all or nothing). If the database already contains data it refuses unless `--force` is passed. Backups do not include R2 files or Supabase Auth accounts.

## Deployment

Costs roughly US$4/month (API on Fly.io) plus domain. Everything else fits in free tiers.

| Component | Primary | Plan B |
|---|---|---|
| Web | Vercel | Netlify (same repo and domain) |
| API (Docker) | Fly.io, 512 MB, always-on | Render free tier (same Docker image) |
| Database & Auth | Supabase Free | Supabase Pro |
| Photos & Models | Cloudflare R2 | Any `FileStorage` adapter |
| DNS | Cloudflare | — |

> Vercel Hobby is restricted to non-commercial use. That risk is explicitly accepted, which is why Netlify is kept ready as a fallback.

### 1. Supabase (database and login)

1. Create the project. Under **Connect**, copy both connection strings: *Transaction pooler* (port 6543) for `DATABASE_URL` and *Session pooler* (port 5432) for `DIRECT_URL`.
2. Under **Authentication → Providers**, enable Google (requires OAuth credentials in Google Cloud) as the sole provider. Keep *Confirm email* enabled and disable the Data API.
3. Under **Authentication → URL Configuration**, set your domain as *Site URL* and add `https://yourdomain.com.ar/**` to *Redirect URLs* (plus the Netlify URL for Plan B).
4. Record the project URL and public (`publishable`/`anon`) key.

### 2. Cloudflare R2 (storage)

1. Create a public bucket (e.g., `cva-muebles`) with a custom domain (`archivos.yourdomain.com.ar`). This URL is `R2_PUBLIC_URL`.
2. Create a second bucket **without** public access (`R2_BACKUP_BUCKET`, mandatory). It stores backups (`backups/`) and unapproved customer photos (`private/`). Do not enable a custom domain or `r2.dev`, and do not add lifecycle rules that delete `private/` (a cleanup rule for abandoned uploads belongs only on the `uploads/` prefix of the public bucket).
3. Create an API token with read/write permissions on both buckets.
4. Configure this CORS policy on the public bucket (required for uploads and the 3D viewer):

```json
[
  {
    "AllowedOrigins": ["https://yourdomain.com.ar"],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 3600
  }
]
```

### 3. API on Fly.io

```bash
fly launch --no-deploy --copy-config        # uses fly.toml; pick your app name
fly secrets set \
  PUBLIC_API_URL=https://api.yourdomain.com.ar \
  DATABASE_URL="postgresql://...:6543/postgres" \
  DIRECT_URL="postgresql://...:5432/postgres" \
  CORS_ORIGINS=https://yourdomain.com.ar \
  WEB_URLS=https://yourdomain.com.ar \
  REVALIDATE_SECRET=<long-random-secret> \
  SUPABASE_URL=https://xxxx.supabase.co \
  OWNER_EMAILS=<owner-google-email> \
  R2_ACCOUNT_ID=... R2_ACCESS_KEY_ID=... R2_SECRET_ACCESS_KEY=... \
  R2_BUCKET=cva-muebles R2_PUBLIC_URL=https://archivos.yourdomain.com.ar \
  R2_BACKUP_BUCKET=cva-muebles-backups
fly deploy
```

On startup, the container applies pending migrations automatically. Scheduled jobs run here (`RUN_JOBS=true`): a DB ping every 3 days to keep Supabase Free active, and a weekly backup to the private bucket.

### 4. Web on Vercel

Import the repository and set `apps/web` as the *Root Directory* (commands are defined in `apps/web/vercel.json`). Environment variables:

```
NEXT_PUBLIC_API_URL=https://api.yourdomain.com.ar
NEXT_PUBLIC_SITE_URL=https://yourdomain.com.ar
NEXT_PUBLIC_FILES_URL=https://archivos.yourdomain.com.ar
NEXT_PUBLIC_AUTH_MODE=supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<public-key>
REVALIDATE_SECRET=<same-as-api>
```

`NEXT_PUBLIC_FILES_URL` must match `R2_PUBLIC_URL`; production builds fail without it. Deploy the API before the web so initial pages can be pre-rendered.

### 5. DNS on Cloudflare

Point `yourdomain.com.ar` to Vercel, `api.yourdomain.com.ar` to Fly, and `archivos.yourdomain.com.ar` to R2. Use the custom domain from day one so CORS and OAuth URLs never change if hosting providers switch.

### Plan B

- **Web on Netlify:** Import the same repo (uses `netlify.toml`) with the same env vars, without pointing the custom domain until needed. Add the Netlify URL to `WEB_URLS` and `CORS_ORIGINS` (comma-separated) so cache revalidation reaches it too.
- **API on Render:** `render.yaml` deploys the same Docker image with `RUN_JOBS=false`. Because the API is stateless, Fly and Render can coexist safely.

## Pre-launch checklist

- [ ] Test real furniture 3D/AR models on both iPhone and Android devices.
- [ ] Replace the estimated measures in the catalog with real ones, and set prices.
- [ ] Configure WhatsApp, address, hours, and map in **Store Settings**.
- [ ] Confirm `AUTH_MODE=supabase` and `STORAGE_DRIVER=r2` in the API. With `NODE_ENV=production`, the API refuses to start in `dev` mode or without `CORS_ORIGINS`, `OWNER_EMAILS`, or `REVALIDATE_SECRET`.
- [ ] Trigger a manual backup from Settings and verify it appears in the private bucket.

## Notes

- Prisma is pinned to 7.10 while 8.x is still a release candidate.
- Backups are gzip-compressed logical JSON exports of all tables in `BACKUP_TABLES`, not `pg_dump`. Restorable via `pnpm db:restore`.
- Changing a product's dimensions requires re-uploading its 3D model so height-based scaling is recalculated.
- Deleting a product keeps its customer gallery photos published (without the product link).
- The admin users screen is read-only.
