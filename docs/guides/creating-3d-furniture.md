# How to Create a Procedural 3D Furniture Model

`tools/muebles-3d` is a private, non-deployed workspace package (`@cva/muebles-3d`) that builds furniture `.glb` models in TypeScript using Three.js, `sharp`, and `@gltf-transform`.

> Straight-lined and modular furniture (cabinets, tables, desks, shelves, beds) should be built here. Heavily carved or upholstered pieces work better as mobile 3D scans uploaded directly through the admin panel.

> Claude follows the same process through the project skill [`furniture-3d-model`](../../.claude/skills/furniture-3d-model/SKILL.md), which loads when a 3D model is requested. Its [detailed reference](../../.claude/skills/furniture-3d-model/references/photo-to-model.md) covers measuring from photos, modeling, and tone.

## 1. Gather Real Inputs

Before coding a new piece, collect:
- Front, side, and detail photos.
- Real-world dimensions in centimeters (width, height, depth).
- Wood finish / materials and which parts move (doors, drawers, hinge side).

If only one measure is certain, solve the others from the photos. Mark matching points in a JSON file (see `tools/muebles-3d/ejemplos/placard.json`) and run:

```bash
pnpm medir <points.json>
```

It prints each measure with its reliability range, the points that fit worst, and the camera of each photo. Solved values are estimates: check them against the real piece.

## 2. Build the Model Module

1. Create a new file under `tools/muebles-3d/src/muebles/<slug>.ts` (use `bajo-mesada.ts` or `placard.ts` as the reference template).
2. Reuse the primitive builders in `tools/muebles-3d/src/piezas/`:
   - `tablas.ts` — boards and structural panels
   - `puertas.ts` — doors with node origin placed at the hinge, including mitered molding frames (`marcoInglete`)
   - `cajones.ts` — sliding drawers
   - `tiradores.ts` — handles
   - `materiales.ts` & `texturas.ts` — procedural wood grain (`cerezo`, `nogal`, `roble`, `pino`), plywood, granite, glass, and dark joint lines
3. If the real piece does not match a standard tone, add its finish to `TONOS_PROPIOS` and set `tonoPropio` on the model. The storefront only shows the default material, so without it the piece appears in `cerezo`.
4. Register the new model in `tools/muebles-3d/src/muebles/index.ts`.

## 3. Contract Rules Every Model Must Satisfy

Defined in `tools/muebles-3d/src/contrato.ts` and enforced automatically by `contrato.test.ts`:

| Rule | Requirement |
|---|---|
| First animation clip | `reposo` (static) — Android Scene Viewer loops clip 0 automatically |
| Interactive clips | `puertas`, `cajon`, `desarmar` (only include those the piece has) |
| Wood variants | `KHR_materials_variants` (`cerezo`, `nogal`, `roble`), pre-tinted textures with white base color; an optional `tonoPropio` goes first and is the default |
| Coordinate system | Meters, Y-up, resting on floor (`Y = 0`), centered on X/Z, no decorative props |
| Budgets | ≤ 2 MB, ≤ 50,000 triangles, ≤ 10 materials (≤ 2 transparent), 1 UV set, 1024 px textures |
| Spec compliance | 0 errors in Khronos `gltf-validator` |

## 4. Generate & Verify

```bash
# Preview in the browser, with live rebuild on save (from the repo root)
pnpm ver

# Save screenshots into tools/muebles-3d/salida/capturas/<name>/
pnpm capturas <name>

# Put the model next to a real photo, seen from the camera printed by pnpm medir
pnpm capturas <name> --camara="-32deg 84deg 4.5m" --campo=29 --foto=<photo>

# Build all .glb files into tools/muebles-3d/salida/ (gitignored)
pnpm --filter @cva/muebles-3d build

# Run contract tests + Khronos gltf-validator + byte-for-byte determinism check
pnpm --filter @cva/muebles-3d test
```

## 5. Upload Through the Admin Panel

1. Create or edit the product in `/admin/productos` with the exact real-world dimensions in cm.
2. Upload the generated `.glb` from `tools/muebles-3d/salida/`.
3. `apps/api` (`ModelProcessor`) automatically validates, scales by product height, compresses textures (JPEG 1024 px, keeping PNG for transparency/normals), and applies Draco geometry compression.
4. Test interactive doors/drawers and real-scale AR on both iOS (Quick Look) and Android (WebXR / Scene Viewer).
