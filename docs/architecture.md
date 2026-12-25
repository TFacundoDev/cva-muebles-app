# System Architecture

CVA Muebles is a single-seller wood furniture showroom built as a pnpm TypeScript monorepo. There is no shopping cart or online checkout—customers browse the catalog, inspect 3D/AR models, save favorites, submit gallery photos, and finalize orders via WhatsApp.

## High-Level Topology

```mermaid
flowchart LR
    Browser["Customer / Owner Browser"]
    Web["apps/web (Next.js 16 on Vercel / Netlify)"]
    API["apps/api (NestJS 12 on Fly.io / Render)"]
    DB[("PostgreSQL + Auth (Supabase)")]
    R2Pub[("Cloudflare R2 Public Bucket")]
    R2Priv[("Cloudflare R2 Private Bucket")]

    Browser -->|"HTTPS (Storefront & Admin)"| Web
    Browser -->|"Direct Presigned PUT (10 min)"| R2Pub
    Browser -->|"REST + Bearer Token"| API
    Web -->|"SSR / ISR Fetch (8s timeout)"| API
    API -->|"POST /api/revalidate"| Web
    API -->|"Prisma (Table Owner, bypasses RLS)"| DB
    API -->|"Read/Write Final Assets"| R2Pub
    API -->|"Backups & Pending Photos"| R2Priv
```

### Core Boundaries

- **API-only data access ([ADR-0002](./adr/0002-api-only-data-access-and-rls.md)):** `apps/web` never queries PostgreSQL directly. Every table enables PostgreSQL RLS with zero public policies so Supabase's public Data API exposes nothing.
- **Hybrid modular API ([ADR-0001](./adr/0001-hybrid-modular-architecture.md)):** Feature modules (`products`, `categories`, `gallery`, `models3d`, `media`, `users`, `favorites`, `auth`, `account`, `store`) follow `controller → service → repository` with concrete classes. Ports and adapters exist only at external boundaries (`FileStorage`, `TokenVerifier`, `ModelSource`, `AiModelProvider`).

---

## Key Flows

### 1. Procedural 3D Build & Upload Pipeline

```mermaid
sequenceDiagram
    actor Owner
    participant Tool as tools/muebles-3d
    participant Panel as Admin Panel (Web)
    participant API as apps/api (ModelProcessor)
    participant R2 as Storage (R2 / Local)
    participant DB as PostgreSQL

    Owner->>Tool: pnpm --filter @cva/muebles-3d build
    Tool-->>Owner: salida/<furniture>.glb (validated with Khronos)
    Owner->>Panel: Select .glb file
    Panel->>API: Request upload ticket
    API-->>Panel: 10-min presigned PUT URL
    Panel->>R2: Upload raw .glb to uploads/
    Panel->>API: Confirm upload & process
    API->>R2: Download raw .glb
    API->>API: Validate, floor-align, scale by height, JPEG 1024px, Draco
    API->>R2: Write optimized .glb to models/
    API->>DB: Persist model path & metadata
    API-->>Panel: Ready (plus optional non-blocking warnings)
```

### 2. Touch-to-Open 3D Viewer & AR

```mermaid
sequenceDiagram
    actor Customer
    participant MV as model-viewer
    participant Parts as ModelParts
    participant AR as iOS Quick Look / Android AR

    Customer->>MV: Open product page
    MV-->>Customer: Render model in static "reposo" clip
    MV->>Parts: Model loaded
    Parts->>Parts: Inspect .glb bounding boxes (closed & open)
    Customer->>MV: Tap door or drawer (<8px drag, <500ms)
    Parts->>MV: positionAndNormalFromPoint(x, y)
    MV-->>Parts: 3D hit coordinates
    Parts->>MV: appendAnimation(clip, forward / reverse)
    MV-->>Customer: Smoothly open or close part
    Customer->>MV: Tap "Ver en mi casa"
    MV->>AR: Launch real-scale AR (USDZ on iOS, GLB on Android)
```

### 3. Moderated Customer Gallery (Two-Bucket Storage)

```mermaid
sequenceDiagram
    actor Customer
    actor Owner
    participant API as apps/api
    participant Priv as R2 Private Bucket
    participant Pub as R2 Public Bucket
    participant DB as PostgreSQL

    Customer->>API: Upload gallery photo (converted to WebP, EXIF stripped)
    API->>Priv: Save private/gallery/<id>.webp
    API->>DB: Insert row (status = pending)
    Owner->>API: Open moderation queue
    API-->>Owner: 15-min signed read URL
    Owner->>API: Approve photo
    API->>Pub: Copy to gallery/<id>.webp
    API->>DB: Update status = approved (optimistic lock)
    API->>Priv: Delete private copy
    Note over Pub: Now publicly visible in storefront gallery
```

### 4. Self-Service Account Deletion (`DELETE /me`)

```mermaid
sequenceDiagram
    actor Customer
    participant Web as apps/web
    participant API as apps/api
    participant DB as PostgreSQL
    participant Storage as R2 (Public & Private)

    Customer->>Web: Confirm deletion (type ELIMINAR)
    Web->>API: DELETE /me
    API->>DB: Transaction: delete favorites, gallery posts, profile
    API->>Storage: Best-effort delete user photos & avatar
    API-->>Web: 204 No Content
    Web->>Web: Sign out & redirect home
    Note over Web: Supabase Auth identity remains; signing in again starts fresh
```
