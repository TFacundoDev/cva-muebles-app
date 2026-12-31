# ADR-0005: Google-only authentication, email-based owner role, and store-only account deletion

- **Status:** Accepted
- **Date:** 2026-12-24

## Context

The store needs customer accounts (for favorites and submitting gallery photos) and an admin role for the single store owner. Supporting passwords adds credential-management and account-recovery burden, while storing a Supabase `service_role` admin key inside the API increases blast radius if the API environment is ever compromised.

Customers also need a self-service way to delete their account and personal data without contacting the owner.

## Decision

1. **Google-only login in production:** Configure Supabase Auth with Google as the sole enabled provider. `SupabaseTokenVerifier` rejects tokens from non-Google providers. In local development (`AUTH_MODE=dev`), a mock token verifier allows passwordless testing with any email.
2. **Email-based owner role:** A user is granted the `owner` role if and only if their email is listed in the `OWNER_EMAILS` environment variable on `apps/api`. All other authenticated users are `customer`.
3. **Store-only account deletion (`DELETE /me`):** When a customer confirms account deletion (typing `ELIMINAR`), `apps/api` atomically deletes their favorites, gallery photo records, and profile from PostgreSQL, removes their stored photos (public and private) and avatar from object storage, and signs them out. The product catalog is never touched, even if the owner deletes their own account.
4. **Keep Supabase Auth user intact:** The API does **not** delete the underlying Google user record in Supabase Auth. If the user signs in again later, they start with a fresh, empty store profile.

## Consequences

### Positive
- Zero password storage, reset flows, or email-verification maintenance.
- `apps/api` never needs a high-privilege Supabase `service_role` key.
- Self-service privacy compliance without manual owner intervention.

### Negative / Trade-offs
- Users without a Google account cannot sign in (they can still browse the catalog, view 3D/AR, and buy via WhatsApp).
- A deleted user's authentication entry remains in Supabase Auth (with no store data attached) unless manually removed in the Supabase dashboard.

## Alternatives Considered

- **Deleting the Supabase Auth user from `DELETE /me`:** Rejected because it requires storing the Supabase `service_role` admin key in `apps/api`.
- **Database-managed role table:** Rejected as unnecessary complexity for a single-owner business; `OWNER_EMAILS` is auditable and enforced at startup in production.
