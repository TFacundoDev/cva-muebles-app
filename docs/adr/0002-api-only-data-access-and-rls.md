# ADR-0002: API-only data access and deny-by-default PostgreSQL RLS

- **Status:** Accepted
- **Date:** 2026-12-23

## Context

The project uses Supabase for PostgreSQL hosting and Google OAuth. By default, Supabase exposes a public PostgREST Data API backed by the project's `anon` key (which is necessarily present in `apps/web` for authentication). If database tables do not have Row Level Security (RLS) enabled, anyone with the public `anon` key could read or mutate tables directly, bypassing API authorization and moderation rules.

## Decision

1. **The web app (`apps/web`) never talks to PostgreSQL or Supabase Data API directly.** All reads and writes go through `apps/api`.
2. **Enable RLS on every database table with zero public policies** (`ALTER TABLE "..." ENABLE ROW LEVEL SECURITY;`). Because `apps/api` connects as the table owner via Prisma, the API continues to operate normally while Supabase's public Data API returns nothing for any table.
3. **Automated enforcement:** A test (`apps/api/src/infrastructure/database/__tests__/rls.spec.ts`) verifies that every table in `schema.prisma` has RLS enabled in migrations. Any new table must include the RLS statement in its migration.
4. Additionally, disable Supabase's Data API in the production dashboard as defense in depth.

## Consequences

### Positive
- Single enforcement point for business rules, role checks, validation (Zod), and cache revalidation (`apps/api`).
- Even if Supabase's Data API is accidentally enabled, no data is exposed via the public `anon` key.
- Automated tests prevent regressions when new tables are added.

### Negative / Trade-offs
- Every frontend feature requires an explicit API endpoint rather than ad-hoc client-side queries.
- Migrations must remember to enable RLS on new tables (caught early by CI).

## Alternatives Considered

- **Querying Supabase directly from Next.js with fine-grained RLS policies:** Rejected because it splits authorization and business logic between SQL policies and NestJS, complicates local development without Supabase, and duplicates validation.
