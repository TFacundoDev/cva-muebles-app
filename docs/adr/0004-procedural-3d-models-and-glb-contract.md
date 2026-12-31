# ADR-0004: Procedural 3D model generation, GLB processing pipeline, and touch-to-open viewer

- **Status:** Accepted
- **Date:** 2026-12-24

## Context

CVA Muebles lets customers inspect furniture in 3D and place it at real-world scale in their home using AR (iOS Quick Look and Android WebXR / Scene Viewer). Hand-modeling every straight-lined furniture piece in Blender is slow and error-prone, while raw `.glb` uploads (including mobile 3D scans) can be oversized, improperly scaled, or incompatible with mobile AR viewers.

Additionally, early designs considered a toolbar of buttons (doors, drawers, wood tones, dimensions) on the product viewer, which added visual clutter on mobile screens.

## Decision

1. **Procedural model generator (`tools/muebles-3d`):** Maintain a private, non-deployed workspace package (`@cva/muebles-3d`) that builds furniture `.glb` files in TypeScript using Three.js, `sharp`, and `gltf-transform`. Every generated model must pass Khronos `gltf-validator` with zero errors/warnings and an automated contract test suite covering:
   - Budget limits: ≤ 2 MB, ≤ 50,000 triangles, ≤ 10 materials (≤ 2 transparent), 1 UV set, 1024 px textures.
   - Real-world dimensions in meters, Y-up, resting on the floor, no decorative props (which would skew height-based scaling).
   - First animation clip named `reposo` (static) because Android Scene Viewer auto-loops the first clip; interactive clips (`puertas`, `cajon`, `desarmar`) with door origins placed on hinges.
   - Wood tone variants (`KHR_materials_variants`: `cerezo`, `nogal`, `roble`) using pre-tinted textures with a white base color (iOS Quick Look ignores multiplicative tint over textures).
2. **Server-side `.glb` processor (`apps/api/src/modules/models3d/model-processor.ts`):** Every uploaded `.glb` is validated, centered, placed on the floor, scaled to the product's real height, deduplicated with `keepUniqueNames: true` (preserving distinct wood materials), texture-compressed to 1024 px JPEG (keeping PNG for transparent textures and normal maps), and Draco-compressed. Exceeding 2 MB emits a warning rather than rejecting the file so mobile scans remain supported.
3. **Touch-to-open interactive viewer (`apps/web`):** Instead of an extra toolbar, users tap directly on doors or drawers on the 3D model (using `positionAndNormalFromPoint` and per-part bounding boxes read from the `.glb`) to toggle animations. Subtle hotspot dots provide keyboard and screen-reader accessibility, and `prefers-reduced-motion` skips animation transitions. Models without movable parts render with no extra controls.

## Consequences

### Positive
- Consistent, lightweight (< 1 MB typical), AR-accurate models guaranteed by automated contract tests.
- Clean, uncluttered product page UX on mobile while still letting customers inspect interiors.
- Backend processor protects the storefront regardless of whether a model comes from `tools/muebles-3d` or a mobile scan.

### Negative / Trade-offs
- Procedural modeling suits straight-lined furniture well; carved or upholstered pieces still rely on 3D scanning.
- Changing a product's height in the admin panel requires re-uploading its model so scaling is recalculated.
- Draco compression support in Android Scene Viewer remains to be verified on physical Android hardware.

## Alternatives Considered

- **Manual modeling in Blender for all products:** Rejected due to iteration speed and lack of automated validation/reusability across similar furniture pieces.
- **Full viewer toolbar (tone selector, dimension overlays, action buttons):** Deferred/reduced to direct touch-to-open to keep the mobile UI minimal and ship faster.
