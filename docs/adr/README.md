# Architecture Decision Records (ADRs)

This directory documents the significant architectural decisions made for **CVA Muebles**. Each record captures the context, the decision, and the trade-offs so future contributors (and AI agents) understand *why* the system is built the way it is.

## Index

| ID | Title | Status | Date |
|---|---|---|---|
| [0001](./0001-hybrid-modular-architecture.md) | Hybrid modular architecture with ports only at external boundaries | Accepted | 2026-11-15 |
| [0002](./0002-api-only-data-access-and-rls.md) | API-only data access and deny-by-default PostgreSQL RLS | Accepted | 2026-12-23 |
| [0003](./0003-direct-uploads-and-two-bucket-storage.md) | Direct presigned uploads and two-bucket R2 storage | Accepted | 2026-12-24 |
| [0004](./0004-procedural-3d-models-and-glb-contract.md) | Procedural 3D model generation, GLB processing pipeline, and touch-to-open viewer | Accepted | 2026-12-24 |
| [0005](./0005-google-only-auth-and-store-only-account-deletion.md) | Google-only authentication, email-based owner role, and store-only account deletion | Accepted | 2026-12-24 |
| [0006](./0006-stale-while-revalidate-storefront-cache.md) | Resilient storefront caching with on-demand revalidation | Accepted | 2026-12-23 |
| [0007](./0007-low-cost-hosting-with-active-fallbacks.md) | Low-cost hosting topology with standby fallbacks and logical backups | Accepted | 2026-12-23 |

## How to add a new ADR

1. Copy [0000-template.md](./0000-template.md) to `NNNN-short-kebab-title.md` using the next sequential number.
2. Fill in **Context**, **Decision**, **Consequences**, and **Alternatives Considered**.
3. Never edit or delete an old decision to rewrite history. If a decision changes, create a new ADR and mark the previous one as `Superseded by ADR-NNNN`.
4. Add the new entry to the index table above.
