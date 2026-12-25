# ADR-0003: Direct presigned uploads and two-bucket R2 storage

- **Status:** Accepted
- **Date:** 2026-12-24

## Context

Users and the store owner upload high-resolution product photos, customer gallery photos, and multi-megabyte 3D `.glb` models. Routing large binary uploads through the 512 MB API container on Fly.io risks memory spikes and timeouts.

Furthermore, customer gallery photos require owner moderation before becoming public; storing unapproved photos in a public bucket would expose them via guessable or leaked URLs before review.

## Decision

1. **Direct presigned uploads:** The browser requests a short-lived upload ticket (10-minute presigned URL) from `apps/api`, uploads the raw file directly to `uploads/` in storage (Cloudflare R2 in production, local disk in dev), and then notifies the API to process it.
2. **Server-side validation and post-processing:** After upload, `apps/api` fetches the raw object, validates its format, converts photos to WebP (which also strips EXIF/GPS metadata), processes `.glb` models, writes the final asset to its target path, and stores only the object path in PostgreSQL.
3. **Two-bucket R2 topology:**
   - **Public bucket (`R2_BUCKET`, served via `R2_PUBLIC_URL`):** Published product photos, approved gallery photos, processed 3D models, and temporary `uploads/` (cleaned up by a bucket lifecycle rule after 1–2 days).
   - **Private bucket (`R2_BACKUP_BUCKET`, mandatory when `STORAGE_DRIVER=r2`, no public domain):** Database backups (`backups/`) and unapproved/hidden customer gallery photos (`private/`). The owner and the photo's author view private photos via 15-minute presigned read URLs.
4. **Moderation transitions:** Approving a gallery photo copies it from the private bucket to the public bucket, updates the DB record with optimistic concurrency control, and deletes the private copy. Hiding or rejecting moves it back to the private bucket.

## Consequences

### Positive
- Large uploads never stream through the API's HTTP request pipeline.
- Unapproved customer photos and database backups are isolated from public internet access.
- Converting photos to WebP reduces bandwidth and removes sensitive EXIF metadata automatically.

### Negative / Trade-offs
- Upload flow requires a 3-step handshake (request ticket → PUT to storage → confirm/process).
- Raw uploaded files briefly exist in `uploads/` on the public bucket until processed and purged by R2 lifecycle rules.
- Hiding a previously approved photo removes it from the public bucket, though CDN/browser caches may retain it briefly unless purged.

## Alternatives Considered

- **Multipart uploads proxied through NestJS:** Rejected due to memory pressure on the 512 MB Fly.io instance and slower client uploads.
- **Single bucket with unguessable UUID keys for unapproved photos:** Rejected because security by obscurity does not provide true access control for unapproved user content or backups.
