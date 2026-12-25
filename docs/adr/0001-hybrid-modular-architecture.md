# ADR-0001: Hybrid modular architecture with ports only at external boundaries

- **Status:** Accepted
- **Date:** 2026-11-15

## Context

CVA Muebles is a single-seller furniture showroom with a catalog, 3D/AR model pipeline, moderated customer gallery, user accounts, favorites, and an admin panel. The backend (`apps/api`, NestJS 12 + Prisma 7) needs to stay easy to navigate and test without drowning a small project in unnecessary Hexagonal/Clean Architecture boilerplate.

At the same time, several external integrations must be swappable between local development (no external accounts required) and production (Supabase, Cloudflare R2, optional AI 3D providers).

## Decision

Adopt a **three-level hybrid architecture** in `apps/api`:

1. **Feature modules (`apps/api/src/modules/`):** Organized by domain (`products`, `categories`, `gallery`, `models3d`, `media`, `users`, `favorites`, `auth`, `store`). A module never queries another module's database tables directly; it calls the owning module's service. Module dependencies remain acyclic (`gallery, favorites → products → categories, media, models3d → media`).
2. **Concrete internal layers:** Inside each module, use `controller → service → repository` with concrete classes. Controllers handle HTTP only, services hold business logic without HTTP knowledge, and repositories are the only layer that calls Prisma.
3. **Ports and adapters only at external boundaries:** Define abstract ports only for swappable external dependencies, wired via environment variables:
   - `FileStorage` → Cloudflare R2 (`r2.storage.ts`) or local disk (`local.storage.ts`)
   - `TokenVerifier` → Supabase Auth or local `dev` mode
   - `ModelSource` → uploaded `.glb` file or AI generation from photos
   - `AiModelProvider` → Meshy or disabled
4. **No repository/database port:** Prisma is used directly inside repositories because PostgreSQL + Prisma is a fixed choice.

## Consequences

### Positive
- Full local development works offline without Supabase or Cloudflare credentials by swapping adapters via `.env`.
- Clear module boundaries prevent tight coupling while avoiding redundant interfaces and DTO mappers for database access.
- Unit testing services and adapters is straightforward.

### Negative / Trade-offs
- Replacing Prisma or PostgreSQL would require touching repository implementations directly.
- Discipline is required to keep cross-module calls going through services rather than Prisma.

## Alternatives Considered

- **Full Hexagonal / Clean Architecture (ports for every repository):** Rejected as over-engineering for a single-team showroom where the database engine is not expected to change.
- **Flat NestJS services calling Prisma directly:** Rejected because separating repositories keeps persistence logic isolated and makes business logic easier to test.
