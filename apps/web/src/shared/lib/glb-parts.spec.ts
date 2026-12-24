// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type GltfJson, hotspotPosition, type ModelPart, parseGlb, pickPart, readParts } from './glb-parts';

function fixture(name: string) {
  const file = readFileSync(`${__dirname}/../../../e2e/fixtures/${name}.glb`);
  return parseGlb(new Uint8Array(file).buffer);
}

function expectBox(box: ModelPart['closed'][number], min: number[], max: number[]) {
  for (let i = 0; i < 3; i++) {
    expect(box.min[i]).toBeCloseTo(min[i]);
    expect(box.max[i]).toBeCloseTo(max[i]);
  }
}

describe('parseGlb', () => {
  it('lee el JSON y el binario', () => {
    const { json, bin } = fixture('mueble');
    expect(json.animations?.map((animation) => animation.name)).toEqual(['reposo', 'puertas', 'cajon']);
    expect(bin?.byteLength).toBeGreaterThan(0);
  });

  it('rechaza un archivo que no es glb', () => {
    expect(() => parseGlb(new TextEncoder().encode('esto no es un modelo, para nada').buffer)).toThrow();
  });
});

describe('readParts', () => {
  const { json, bin } = fixture('mueble');
  const [doors, drawer] = readParts(json, bin);

  it('calcula las cajas con la escala y el corrimiento de "normalizado"', () => {
    expect(doors.clip).toBe('puertas');
    expect(drawer.clip).toBe('cajon');
    expect(drawer.duration).toBe(1);
    expectBox(drawer.closed[0], [-0.5, 0.75, -0.075], [0.5, 1.05, 0.25]);
    expectBox(doors.closed[0], [-0.5, 0.125, 0.205], [0.5, 0.7, 0.245]);
  });

  it('calcula la pose abierta con el último cuadro', () => {
    expectBox(drawer.open[0], [-0.5, 0.75, 0.225], [0.5, 1.05, 0.55]);
    // La puerta giró sobre la bisagra: ahora sale hacia el frente.
    expect(doors.open[0].max[2]).toBeGreaterThan(1);
  });

  it('compone rotaciones de los padres', () => {
    const half = Math.SQRT1_2;
    const rotated: GltfJson = {
      scenes: [{ nodes: [0] }],
      nodes: [
        { rotation: [0, half, 0, half], children: [1] },
        { translation: [1, 0, 0], mesh: 0 },
      ],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
      accessors: [
        { componentType: 5126, count: 8, type: 'VEC3', min: [0, 0, 0], max: [2, 1, 1] },
        { componentType: 5126, count: 2, type: 'SCALAR', max: [1] },
      ],
      animations: [
        {
          name: 'cajon',
          channels: [{ sampler: 0, target: { node: 1, path: 'translation' } }],
          samplers: [{ input: 1, output: 0 }],
        },
      ],
    };
    expectBox(readParts(rotated, null)[0].closed[0], [0, 0, -3], [1, 1, -1]);
  });

  it('ignora los clips que no se abren y los modelos sin movimientos', () => {
    const still = fixture('sin-movimiento');
    expect(readParts(still.json, still.bin)).toEqual([]);
    const other = { ...json, animations: json.animations?.map((item) => ({ ...item, name: 'desarmar' })) };
    expect(readParts(other, bin)).toEqual([]);
  });
});

describe('pickPart', () => {
  const parts: ModelPart[] = [
    {
      clip: 'puertas',
      duration: 1,
      closed: [{ min: [0, 0, 0], max: [2, 2, 0.1] }],
      open: [{ min: [0, 0, 0], max: [0.1, 2, 2] }],
    },
    {
      clip: 'cajon',
      duration: 1,
      closed: [{ min: [0, 0, 0], max: [1, 0.5, 0.1] }],
      open: [{ min: [0, 0, 0.5], max: [1, 0.5, 0.6] }],
    },
  ];
  const closed = () => false;

  it('elige la caja que contiene el punto y, si son varias, la más chica', () => {
    expect(pickPart(parts, { x: 1.5, y: 1, z: 0.05 }, closed)).toBe('puertas');
    expect(pickPart(parts, { x: 0.5, y: 0.2, z: 0.05 }, closed)).toBe('cajon');
    expect(pickPart(parts, { x: 1, y: 1, z: 1 }, closed)).toBeNull();
  });

  it('acepta un toque apenas afuera', () => {
    expect(pickPart(parts, { x: 2.005, y: 1, z: 0.05 }, closed)).toBe('puertas');
  });

  it('busca la parte abierta donde quedó', () => {
    expect(pickPart(parts, { x: 0.5, y: 0.2, z: 0.6 }, (clip) => clip === 'cajon')).toBe('cajon');
    expect(pickPart(parts, { x: 0.5, y: 0.2, z: 0.6 }, closed)).toBeNull();
  });

  it('pone el botón en el frente de la pieza más grande', () => {
    expect(hotspotPosition([parts[1].closed[0], parts[0].closed[0]])).toBe('1m 1m 0.1m');
  });
});
