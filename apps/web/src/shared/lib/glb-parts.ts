// Parses the .glb in the browser to find which parts move (doors, drawer) and
// where they are. Bounding boxes are output in glb scene coordinates, matching
// model-viewer's positionAndNormalFromPoint().

/** Supported animation clip names representing interactive furniture parts. */
export const PART_CLIPS = ['puertas', 'cajon'] as const;

/** Identifier of an interactive animated part clip. */
export type PartClip = (typeof PART_CLIPS)[number];

/** 3D coordinate tuple `[x, y, z]` in glTF scene meters. */
export type Vec3 = [number, number, number];

/** Axis-aligned 3D bounding box in glTF scene coordinates. */
export interface Box {
  min: Vec3;
  max: Vec3;
}

/** Parsed interactive furniture part with closed and open bounding boxes. */
export interface ModelPart {
  clip: PartClip;
  /** Motion duration in seconds. */
  duration: number;
  /** One box per door leaf or drawer: merging them would occlude the space in between. */
  closed: Box[];
  open: Box[];
}

type Path = 'translation' | 'rotation' | 'scale';
interface GltfNode {
  children?: number[];
  mesh?: number;
  matrix?: number[];
  translation?: number[];
  rotation?: number[];
  scale?: number[];
}
interface GltfAccessor {
  bufferView?: number;
  byteOffset?: number;
  componentType: number;
  normalized?: boolean;
  count: number;
  type: string;
  min?: number[];
  max?: number[];
}
/** Minimal glTF 2.0 JSON structure needed to compute animated part bounding boxes. */
export interface GltfJson {
  scene?: number;
  scenes?: { nodes?: number[] }[];
  nodes?: GltfNode[];
  meshes?: { primitives: { attributes: { POSITION?: number } }[] }[];
  accessors?: GltfAccessor[];
  bufferViews?: { byteOffset?: number; byteStride?: number }[];
  animations?: {
    name?: string;
    channels: { sampler: number; target: { node?: number; path: string } }[];
    samplers: { input: number; output: number; interpolation?: string }[];
  }[];
}

type Pose = Map<number, Partial<Record<Path, number[]>>>;
type Matrix = number[]; // Column-major 4x4, as in glTF.

const GLB_MAGIC = 0x46546c67;
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;

/**
 * Parses a binary `.glb` buffer into its JSON descriptor and binary chunk view.
 *
 * @param buffer - Raw `.glb` file bytes.
 * @returns Parsed glTF JSON object and optional binary data view.
 */
export function parseGlb(buffer: ArrayBuffer): { json: GltfJson; bin: DataView | null } {
  const view = new DataView(buffer);
  if (view.byteLength < 20 || view.getUint32(0, true) !== GLB_MAGIC) throw new Error('No es un .glb');
  let json: GltfJson | null = null;
  let bin: DataView | null = null;
  for (let offset = 12; offset + 8 <= view.byteLength; ) {
    const length = view.getUint32(offset, true);
    const type = view.getUint32(offset + 4, true);
    if (type === CHUNK_JSON) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, offset + 8, length)));
    if (type === CHUNK_BIN) bin = new DataView(buffer, offset + 8, length);
    offset += 8 + length;
  }
  if (!json) throw new Error('El .glb no tiene JSON');
  return { json, bin };
}

const COMPONENTS: Record<number, { size: number; max: number; read(view: DataView, at: number): number }> = {
  5120: { size: 1, max: 127, read: (v, at) => v.getInt8(at) },
  5121: { size: 1, max: 255, read: (v, at) => v.getUint8(at) },
  5122: { size: 2, max: 32767, read: (v, at) => v.getInt16(at, true) },
  5123: { size: 2, max: 65535, read: (v, at) => v.getUint16(at, true) },
  5126: { size: 4, max: 1, read: (v, at) => v.getFloat32(at, true) },
};

function normalize(accessor: GltfAccessor, value: number): number {
  return accessor.normalized ? Math.max(value / COMPONENTS[accessor.componentType].max, -1) : value;
}

/** Reads one element from an animation accessor (vec3 or vec4). */
function readElement(json: GltfJson, bin: DataView, accessor: GltfAccessor, index: number): number[] | null {
  const bufferView = json.bufferViews?.[accessor.bufferView ?? -1];
  const component = COMPONENTS[accessor.componentType];
  if (!bufferView || !component) return null;
  const width = accessor.type === 'VEC4' ? 4 : 3;
  const stride = bufferView.byteStride ?? width * component.size;
  const start = (bufferView.byteOffset ?? 0) + (accessor.byteOffset ?? 0) + index * stride;
  if (start + width * component.size > bin.byteLength) return null;
  return Array.from({ length: width }, (_, i) => normalize(accessor, component.read(bin, start + i * component.size)));
}

/**
 * Computes a node's 4x4 column-major local transform matrix, applying an optional animation pose override.
 *
 * @param node - glTF scene node.
 * @param pose - Optional animated translation, rotation, or scale overrides.
 * @returns 16-element column-major transformation matrix.
 */
export function localMatrix(node: GltfNode, pose: Partial<Record<Path, number[]>> = {}): Matrix {
  if (node.matrix) return node.matrix;
  const [tx, ty, tz] = pose.translation ?? node.translation ?? [0, 0, 0];
  const [x, y, z, w] = pose.rotation ?? node.rotation ?? [0, 0, 0, 1];
  const [sx, sy, sz] = pose.scale ?? node.scale ?? [1, 1, 1];
  return [
    (1 - 2 * (y * y + z * z)) * sx,
    2 * (x * y + z * w) * sx,
    2 * (x * z - y * w) * sx,
    0,
    2 * (x * y - z * w) * sy,
    (1 - 2 * (x * x + z * z)) * sy,
    2 * (y * z + x * w) * sy,
    0,
    2 * (x * z + y * w) * sz,
    2 * (y * z - x * w) * sz,
    (1 - 2 * (x * x + y * y)) * sz,
    0,
    tx,
    ty,
    tz,
    1,
  ];
}

/**
 * Multiplies two 4x4 column-major matrices (`a * b`).
 *
 * @param a - Left-hand 4x4 matrix.
 * @param b - Right-hand 4x4 matrix.
 * @returns Resulting 4x4 column-major matrix.
 */
export function multiply(a: Matrix, b: Matrix): Matrix {
  return Array.from({ length: 16 }, (_, i) => {
    const column = Math.floor(i / 4) * 4;
    const row = i % 4;
    return a[row] * b[column] + a[row + 4] * b[column + 1] + a[row + 8] * b[column + 2] + a[row + 12] * b[column + 3];
  });
}

function union(boxes: Box[]): Box | null {
  if (boxes.length === 0) return null;
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const box of boxes) {
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis], box.min[axis]);
      max[axis] = Math.max(max[axis], box.max[axis]);
    }
  }
  return { min, max };
}

/** Bounding box of a node and all its children, with accumulated parent transforms. */
function subtreeBox(json: GltfJson, index: number, parent: Matrix, pose: Pose): Box | null {
  const node = json.nodes?.[index];
  if (!node) return null;
  const world = multiply(parent, localMatrix(node, pose.get(index)));
  const boxes: Box[] = [];
  for (const primitive of json.meshes?.[node.mesh ?? -1]?.primitives ?? []) {
    const accessor = json.accessors?.[primitive.attributes.POSITION ?? -1];
    const { min, max } = accessor ?? {};
    if (!accessor || !min || !max) continue;
    for (let corner = 0; corner < 8; corner++) {
      const [x, y, z] = [0, 1, 2].map((axis) => normalize(accessor, corner & (1 << axis) ? max[axis] : min[axis]));
      const point = [0, 1, 2].map(
        (row) => world[row] * x + world[row + 4] * y + world[row + 8] * z + world[row + 12],
      ) as Vec3;
      boxes.push({ min: point, max: point });
    }
  }
  for (const child of node.children ?? []) {
    const box = subtreeBox(json, child, world, pose);
    if (box) boxes.push(box);
  }
  return union(boxes);
}

/** Accumulated parent transform matrix for each node in the scene. */
function parentMatrices(json: GltfJson): Map<number, Matrix> {
  const result = new Map<number, Matrix>();
  const visit = (index: number, parent: Matrix) => {
    const node = json.nodes?.[index];
    if (!node || result.has(index)) return;
    result.set(index, parent);
    const world = multiply(parent, localMatrix(node));
    for (const child of node.children ?? []) visit(child, world);
  };
  const identity = localMatrix({});
  for (const root of json.scenes?.[json.scene ?? 0]?.nodes ?? []) visit(root, identity);
  return result;
}

/**
 * Extracts interactive animated parts and their closed/open bounding boxes from a parsed glTF scene.
 *
 * @param json - Parsed glTF JSON descriptor.
 * @param bin - Binary chunk view, or `null` if absent.
 * @returns List of interactive model parts found in `PART_CLIPS`.
 */
export function readParts(json: GltfJson, bin: DataView | null): ModelPart[] {
  const parents = parentMatrices(json);
  const parts: ModelPart[] = [];
  for (const clip of PART_CLIPS) {
    const animation = json.animations?.find((item) => item.name === clip);
    if (!animation) continue;

    let duration = 0;
    // The open pose is the last keyframe of each channel.
    const openPose: Pose = new Map();
    for (const channel of animation.channels) {
      const { node, path } = channel.target;
      const sampler = animation.samplers[channel.sampler];
      if (node === undefined || !sampler) continue;
      duration = Math.max(duration, json.accessors?.[sampler.input]?.max?.[0] ?? 0);
      const pose = openPose.get(node) ?? {};
      openPose.set(node, pose);
      const output = json.accessors?.[sampler.output];
      if (!bin || !output || (path !== 'translation' && path !== 'rotation' && path !== 'scale')) continue;
      // In CUBICSPLINE, each keyframe stores in-tangent, value, and out-tangent.
      const last = output.count - (sampler.interpolation === 'CUBICSPLINE' ? 2 : 1);
      const value = readElement(json, bin, output, last);
      if (value) pose[path] = value;
    }

    const closed: Box[] = [];
    const open: Box[] = [];
    for (const index of openPose.keys()) {
      const parent = parents.get(index);
      if (!parent) continue;
      const before = subtreeBox(json, index, parent, new Map());
      const after = subtreeBox(json, index, parent, openPose);
      if (before && after) {
        closed.push(before);
        open.push(after);
      }
    }
    if (closed.length > 0 && duration > 0) parts.push({ clip, duration, closed, open });
  }
  return parts;
}

/**
 * Picks the tapped interactive part at a 3D hit point; when multiple boxes overlap, the smallest wins.
 *
 * @param parts - Available interactive model parts.
 * @param point - 3D hit coordinates in glTF scene space.
 * @param isOpen - Callback returning whether a given part clip is currently open.
 * @param margin - Hit-testing padding in meters around each bounding box.
 * @returns Matching {@link PartClip}, or `null` if the point does not hit any part.
 */
export function pickPart(
  parts: ModelPart[],
  point: { x: number; y: number; z: number },
  isOpen: (clip: PartClip) => boolean,
  margin = 0.01,
): PartClip | null {
  const coords = [point.x, point.y, point.z];
  let best: { clip: PartClip; volume: number } | null = null;
  for (const part of parts) {
    for (const box of isOpen(part.clip) ? part.open : part.closed) {
      if (!coords.every((value, i) => value >= box.min[i] - margin && value <= box.max[i] + margin)) continue;
      const volume = [0, 1, 2].reduce((total, i) => total * (box.max[i] - box.min[i] + 2 * margin), 1);
      if (!best || volume < best.volume) best = { clip: part.clip, volume };
    }
  }
  return best?.clip ?? null;
}

/**
 * Computes the `model-viewer` hotspot position string at the front-center of the largest bounding box.
 *
 * @param boxes - Bounding boxes belonging to a part's closed pose.
 * @returns Space-separated coordinate string formatted with meter units (`"x m y m z m"`).
 */
export function hotspotPosition(boxes: Box[]): string {
  const area = (box: Box) => (box.max[0] - box.min[0]) * (box.max[1] - box.min[1]);
  const main = boxes.reduce((largest, box) => (area(box) > area(largest) ? box : largest));
  return `${(main.min[0] + main.max[0]) / 2}m ${(main.min[1] + main.max[1]) / 2}m ${main.max[2]}m`;
}
