# From Photos to Model

Commands run from the repository root unless noted. Run `pnpm install` first on a fresh checkout.

## 1. What to ask for

- Front, side, and three-quarter photos, plus one with everything open. Uncropped: `pnpm medir` assumes the camera points at the center of the image.
- One measure taken with a tape. Height is usually the easiest.
- Which parts open, on which side each door hinges, and anything visible that is not part of the piece.
- Which area of the photo shows the real tone.

## 2. Solving measures: `pnpm medir <points.json>`

Copy the structure of `tools/muebles-3d/ejemplos/placard.json`:

| Field | Content |
|---|---|
| `conocidas` | Certain measures in meters. At least one |
| `incognitas` | Measures to solve, with a rough starting value |
| `fotos[].tamano` | Photo size in pixels, `[width, height]` |
| `fotos[].puntos` | `[x, y, z, pixelX, pixelY]` |

`x` grows from the left edge and `y` from the floor. `z` is `0` at the front face of the carcass, `"-fondo"` at the back, and positive in front of it (door faces are about `0.02`). A coordinate is a number, a measure name, or a sum such as `"ancho - 0.02"`.

Reading the points:

- Mark sharp corners: carcass corners, door and drawer edges, shelf fronts. Aim for 15 or more per photo.
- Include back corners in at least one photo. Without them the depth cannot be solved.
- Name a measure once and reuse it in every photo. Two photos from different sides are what makes the depth reliable.
- Zoom in before reading a pixel. From `tools/muebles-3d`, this enlarges a 200 × 200 px area four times; divide the coordinates by 4 and add the offset:

```bash
node -e "require('sharp')('photo.jpg').autoOrient().extract({ left: 0, top: 0, width: 200, height: 200 }).resize(800).toFile('salida/zoom.png')"
```

Reading the result:

- An average error under about 4 px is good. A point far above the rest is usually misread: check it first.
- `poco confiable` means the value depends on the lens. Add points at other depths or another photo.
- Round to believable workshop values, and tell the owner which ones to check with a tape.

## 3. Modeling

- Units are meters. The model is centered on X and Z and rests on `Y = 0`.
- Reuse `src/piezas/` before writing new geometry: `caja`, `tabla`, `rect`, `torneado` (boards and turned parts), `bastidor`, `marcoInglete`, `arco`, `perno` (doors and hinges), `cajaCajon` (drawers), `tirador` (knobs).
- A door's origin is its hinge edge; use `correrOrigen` for right-hinged doors. All doors move in the `puertas` clip and all drawers in `cajon`.
- Check that open doors do not hide their neighbors; about 90° (`apertura` 1.6) is enough for a middle door.
- With several drawers in a column, give the lower ones a longer `recorrido`, so each interior stays visible.
- The viewer draws no contact shadows, so thin gaps vanish. Mark grooves and door outlines with the dark `junta` material.
- Do not overlap coplanar faces: they flicker.
- Pass turned parts through `proyectarVeta`, so their grain matches the scale of the boards.

## 4. Tone and grain

- Measure the tone in an evenly lit area, never in direct sun. Render the crop before measuring, because sharp computes `stats()` on the original image and ignores `extract()`:

```bash
node -e "const s=require('sharp');s('photo.jpg').autoOrient().extract({left:0,top:0,width:80,height:80}).png().toBuffer().then(b=>s(b).stats()).then(r=>console.log(r.channels.map(c=>Math.round(c.mean))))"
```

- Add a new finish to `TONOS_PROPIOS` in `src/piezas/materiales.ts` and set `tonoPropio` on the model.
- Keep the grain nearly straight and low in contrast. Strong waves look like a cartoon.
- Vary `semilla` between boards, so they do not repeat the same grain.

## 5. Comparing: `pnpm capturas <name>`

Rebuilds the models and saves front, three-quarter, side, detail, and open shots in `tools/muebles-3d/salida/capturas/<name>/`. To compare with a photo from its own viewpoint, complete the line printed by `pnpm medir`:

```bash
pnpm capturas placard --camara="-9.7deg 82.0deg 4.03m" --campo=32 --abrir=puertas --foto=photo.jpg
```

This also writes `<photo>-comparacion.png`, with the photo on the left and the model on the right. Write options with `=`, because the camera value starts with a dash.

Check in this order: outline and proportions, position of doors and drawers, joints and moldings, handles and hinges, tone, grain.

It uses Playwright's Chromium, or the installed Chrome when that is missing. If neither exists, run `pnpm --filter @cva/muebles-3d exec playwright install chromium`. If the environment blocks that download, say that the look was not checked.
