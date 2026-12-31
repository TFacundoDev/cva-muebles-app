---
name: furniture-3d-model
description: "Trigger: modelo 3D, mueble en 3D, fotos de un mueble, .glb, tools/muebles-3d, furniture 3D model. Build or change a furniture model from photos and compare it with them."
license: Apache-2.0
metadata:
  author: "cva-muebles"
  version: "1.0"
---

## Activation Contract

Load when creating, correcting, or measuring a furniture model in `tools/muebles-3d`.

## Hard Rules

- Read `references/photo-to-model.md` before writing code.
- Build locally with this package. Never use a paid or external 3D generation service, and never upload the owner's photos anywhere.
- Do not commit the owner's photos or any `.glb`.
- Never invent a measure silently: report which values are certain, solved from photos, or guessed.
- Do not add parts the owner did not confirm. Ask when a photo is ambiguous.
- Never judge the look from code or tests: open the screenshots and compare them with the photos.
- Keep existing models unchanged: a shared primitive may gain options, but its current output stays identical.
- If the finish is not `cerezo`, set `tonoPropio`; the store shows only the default material.

## Decision Gates

| Situation | Action |
|---|---|
| Heavily carved or upholstered piece | Recommend a phone 3D scan; do not model it |
| All measures known | Skip `pnpm medir` |
| Some measure missing | Get one certain measure, then solve the rest with `pnpm medir` |
| No certain measure at all | Ask for one; photos carry no scale |
| Sun and shade in the photo | Ask which one is the real tone |

## Execution Steps

1. Collect photos, one certain measure, moving parts, hinge sides, and finish. Ask one question at a time.
2. Solve missing measures: `pnpm medir <points.json>`.
3. Write `src/muebles/<name>.ts`, using the closest existing model as template, and register it in `src/muebles/index.ts`.
4. Add `test/<name>.test.ts` for its measures, moving parts, and openings.
5. Run `pnpm capturas <name>` and view every image. Then compare each photo from its own angle with the `--camara` line printed by `pnpm medir`.
6. Fix and repeat step 5 until proportions, joints, and tone match.
7. Run `pnpm --filter @cva/muebles-3d test`, `pnpm --filter @cva/muebles-3d typecheck`, and `pnpm lint`.

## Output Contract

Return, in the owner's language and without jargon: a comparison image, the final measures marked as certain, solved, or guessed, what differs from the photos, and how to view it (`pnpm ver`). State that `.glb` files are not in git: after pulling, `pnpm ver` rebuilds them into `tools/muebles-3d/salida/`, ready to upload from the admin panel.

## References

- `references/photo-to-model.md` — measuring, modeling, and comparing in detail.
- `docs/guides/creating-3d-furniture.md` — contract limits and upload steps.
- `tools/muebles-3d/ejemplos/placard.json` — complete input for `pnpm medir`.
- `tools/muebles-3d/src/muebles/placard.ts` — model built with this process.
