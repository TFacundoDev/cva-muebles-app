/** Shortest edge ratio drawn, so very flat or very tall pieces stay legible. */
const MIN_RATIO = 0.3;
/** Room for the box inside the view box; the margins around it hold the labels. */
const AREA = { x: 92, y: 12, width: 176, height: 148 };
/** Oblique projection of the depth axis: foreshortening and angle. */
const DEPTH = { x: 0.6 * Math.cos(Math.PI / 6), y: 0.6 * Math.sin(Math.PI / 6) };

const cm = (value: number) => `${value.toLocaleString('es-AR')} cm`;

/**
 * Edge lengths of the drawing, relative to the longest side and clamped to stay legible.
 *
 * @param sides - Real width, depth, and height.
 * @returns Ratios between `0.3` and `1`, in the same order.
 */
export function drawingRatios(sides: [number, number, number]): [number, number, number] {
  const longest = Math.max(...sides);
  return sides.map((side) => Math.max(MIN_RATIO, side / longest)) as [number, number, number];
}

function Label({
  x,
  y,
  anchor,
  name,
  value,
}: {
  x: number;
  y: number;
  anchor: 'start' | 'middle' | 'end';
  name: string;
  value: number;
}) {
  return (
    <text x={x} y={y} textAnchor={anchor} className="text-[14px]">
      <tspan x={x} className="fill-muted">
        {name}
      </tspan>
      <tspan x={x} dy="17" className="fill-ink font-semibold">
        {cm(value)}
      </tspan>
    </text>
  );
}

/** Line drawing of the piece as a box, with its real proportions. */
function Box({ width, depth, height }: { width: number; depth: number; height: number }) {
  const [w, d, h] = drawingRatios([width, depth, height]);
  const scale = Math.min(AREA.width / (w + d * DEPTH.x), AREA.height / (h + d * DEPTH.y));
  const front = { width: w * scale, height: h * scale };
  const back = { x: d * scale * DEPTH.x, y: d * scale * DEPTH.y };
  const left = AREA.x + (AREA.width - front.width - back.x) / 2;
  const top = AREA.y + back.y;
  const right = left + front.width;
  const bottom = top + front.height;

  return (
    <svg
      role="img"
      aria-label={`Medidas: ${cm(width)} de ancho, ${cm(depth)} de profundidad y ${cm(height)} de alto`}
      viewBox={`0 0 360 ${Math.ceil(bottom + 46)}`}
      fill="none"
      className="w-full max-w-[400px]"
    >
      <path
        d={`M${left} ${bottom}l${back.x} ${-back.y}h${front.width}M${left + back.x} ${bottom - back.y}v${-front.height}`}
        className="stroke-line"
        strokeWidth={1.2}
        strokeDasharray="4 4"
      />
      <path
        d={`M${left} ${top}h${front.width}v${front.height}h${-front.width}zM${left} ${top}l${back.x} ${-back.y}h${front.width}l${-back.x} ${back.y}M${right + back.x} ${top - back.y}v${front.height}l${-back.x} ${back.y}`}
        className="stroke-walnut"
        strokeWidth={1.4}
        strokeLinejoin="round"
        data-testid="measures-edges"
      />
      <Label x={left - 10} y={top + front.height / 2 - 4} anchor="end" name="Alto" value={height} />
      <Label x={left + front.width / 2} y={bottom + 20} anchor="middle" name="Ancho" value={width} />
      <Label x={right + back.x / 2 + 14} y={bottom - back.y / 2 + 16} anchor="start" name="Prof." value={depth} />
    </svg>
  );
}

/**
 * Product measurements: a proportional box drawing when the three are known,
 * otherwise a short list of the available ones.
 *
 * @returns Measures section, or `null` when no measure is known.
 */
export function ProductMeasures({
  widthCm,
  depthCm,
  heightCm,
}: {
  widthCm: number | null;
  depthCm: number | null;
  heightCm: number | null;
}) {
  const known = (
    [
      ['Ancho', widthCm],
      ['Profundidad', depthCm],
      ['Alto', heightCm],
    ] as const
  ).filter((side): side is [(typeof side)[0], number] => side[1] != null && side[1] > 0);
  if (!known.length) return null;

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-[20px]">Medidas</h2>
      {known.length === 3 ? (
        <Box width={known[0][1]} depth={known[1][1]} height={known[2][1]} />
      ) : (
        <dl className="flex flex-col">
          {known.map(([name, value]) => (
            <div key={name} className="flex justify-between gap-4 border-b border-line py-3 text-[15px]">
              <dt className="text-muted">{name}</dt>
              <dd className="font-semibold">{cm(value)}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
