// Genera los .glb chiquitos de las pruebas, sin dependencias:
//   node e2e/fixtures/build-glb.mjs
// mueble.glb tiene una puerta y un cajón; sin-movimiento.glb, solo el clip "reposo".
import { writeFileSync } from 'node:fs';

const chunks = [];
const bufferViews = [];
const accessors = [];
let length = 0;

function accessor(array, type, width, extra = {}) {
  const bytes = Buffer.from(array.buffer);
  bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length });
  const padded = Buffer.alloc(Math.ceil(bytes.length / 4) * 4);
  bytes.copy(padded);
  chunks.push(padded);
  length += padded.length;
  accessors.push({
    bufferView: bufferViews.length - 1,
    componentType: array instanceof Float32Array ? 5126 : 5123,
    count: array.length / width,
    type,
    ...extra,
  });
  return accessors.length - 1;
}

/** Caja con las 6 caras; devuelve el índice de la malla. */
const meshes = [];
function box(min, max, material) {
  const corner = (i) => [0, 1, 2].map((axis) => (i & (1 << axis) ? max[axis] : min[axis]));
  const positions = Array.from({ length: 8 }, (_, i) => corner(i)).flat();
  const faces = [
    [0, 4, 6, 2],
    [1, 3, 7, 5],
    [0, 1, 5, 4],
    [2, 6, 7, 3],
    [0, 2, 3, 1],
    [4, 5, 7, 6],
  ];
  const indices = faces.flatMap(([a, b, c, d]) => [a, b, c, a, c, d]);
  meshes.push({
    primitives: [
      {
        attributes: { POSITION: accessor(new Float32Array(positions), 'VEC3', 3, { min, max }) },
        indices: accessor(new Uint16Array(indices), 'SCALAR', 1),
        material,
      },
    ],
  });
  return meshes.length - 1;
}

const color = (r, g, b) => ({ pbrMetallicRoughness: { baseColorFactor: [r, g, b, 1], metallicFactor: 0 } });
const materials = [color(0.35, 0.2, 0.1), color(0.7, 0.45, 0.25), color(0.85, 0.65, 0.4)];
// El nodo "normalizado" imita al envoltorio que agrega la API al subir un modelo.
const nodes = [
  { name: 'normalizado', scale: [0.5, 0.5, 0.5], translation: [0, 0.1, 0], children: [1, 2, 3] },
  { name: 'cuerpo', mesh: box([-1, 0, -0.5], [1, 2, 0.4], 0) },
  // El origen de la puerta es la bisagra, a la izquierda.
  { name: 'puerta', translation: [-1, 0, 0.45], mesh: box([0, 0.05, -0.04], [2, 1.2, 0.04], 1) },
  { name: 'cajon', translation: [0, 1.6, 0.45], mesh: box([-1, -0.3, -0.6], [1, 0.3, 0.05], 2) },
];

const times = accessor(new Float32Array([0, 1]), 'SCALAR', 1, { min: [0], max: [1] });
function clip(name, node, path, from, to) {
  const type = from.length === 4 ? 'VEC4' : 'VEC3';
  const output = accessor(new Float32Array([...from, ...to]), type, from.length);
  return { name, samplers: [{ input: times, output }], channels: [{ sampler: 0, target: { node, path } }] };
}

const turn = (degrees) => [0, Math.sin((degrees * Math.PI) / 360), 0, Math.cos((degrees * Math.PI) / 360)];
const rest = clip('reposo', 0, 'translation', [0, 0.1, 0], [0, 0.1, 0]);
const motions = [
  clip('puertas', 2, 'rotation', turn(0), turn(-100)),
  clip('cajon', 3, 'translation', [0, 1.6, 0.45], [0, 1.6, 1.05]),
];

function write(file, animations) {
  const bin = Buffer.concat(chunks);
  const json = Buffer.from(
    JSON.stringify({
      asset: { version: '2.0' },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes,
      meshes,
      materials,
      accessors,
      bufferViews,
      buffers: [{ byteLength: bin.length }],
      animations,
    }),
  );
  const paddedJson = Buffer.alloc(Math.ceil(json.length / 4) * 4, ' ');
  json.copy(paddedJson);
  const header = (...values) => Buffer.from(new Uint32Array(values).buffer);
  writeFileSync(
    new URL(file, import.meta.url),
    Buffer.concat([
      header(0x46546c67, 2, 28 + paddedJson.length + bin.length),
      header(paddedJson.length, 0x4e4f534a),
      paddedJson,
      header(bin.length, 0x004e4942),
      bin,
    ]),
  );
}

write('mueble.glb', [rest, ...motions]);
write('sin-movimiento.glb', [rest]);
