import type { Animation, Material, Node } from '@gltf-transform/core';
import type { KHRMaterialsVariants, MappingList } from '@gltf-transform/extensions';
import sharp from 'sharp';
import { beforeAll, describe, expect, it } from 'vitest';
import { CLIP_REPOSO, LIMITES, MOVIMIENTOS, medir } from '../src/contrato.js';
import { MUEBLES } from '../src/muebles/index.js';
import { TONOS, TONOS_PROPIOS, tonosDe } from '../src/piezas/materiales.js';
import { armar, caja, cajaLocal, type MuebleArmado } from './ayudas.js';

/** Valores de salida de un canal, agrupados por fotograma. */
function fotogramas(anim: Animation, nodo?: Node) {
  return anim
    .listChannels()
    .filter((c) => !nodo || c.getTargetNode() === nodo)
    .map((c) => {
      const salida = c.getSampler()?.getOutput();
      const n = salida?.getElementSize() ?? 1;
      const valores = Array.from(salida?.getArray() ?? []);
      const cuadros = Array.from({ length: valores.length / n }, (_, i) => valores.slice(i * n, i * n + n));
      return { canal: c, cuadros };
    });
}

const cerca = (a: number[], b: number[], tol = 1e-4) => a.every((v, i) => Math.abs(v - b[i]) < tol);

/** Rota un punto con un cuaternión (x, y, z, w): v + 2w(q×v) + 2 q×(q×v). */
function rotar(v: [number, number, number], q: [number, number, number, number]): [number, number, number] {
  const [x, y, z, w] = q;
  const cruz = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const t = cruz([x, y, z], v).map((c) => 2 * c);
  const u = cruz([x, y, z], t);
  return [v[0] + w * t[0] + u[0], v[1] + w * t[1] + u[1], v[2] + w * t[2] + u[2]];
}

describe.each(Object.entries(MUEBLES))('contrato: %s', (_, crear) => {
  let m: MuebleArmado;
  beforeAll(async () => {
    m = await armar(crear);
  });

  it('pasa el validador de Khronos sin errores', () => {
    const errores = m.informe.issues.messages.filter((x) => x.severity === 0);
    expect(errores).toEqual([]);
    expect(m.informe.issues.numErrors).toBe(0);
  });

  describe('movimientos', () => {
    it('el primer clip es reposo y no mueve nada', () => {
      const [primero] = m.doc.getRoot().listAnimations();
      expect(primero.getName()).toBe(CLIP_REPOSO);
      for (const { cuadros } of fotogramas(primero)) {
        for (const c of cuadros) expect(cerca(c, cuadros[0])).toBe(true);
      }
    });

    it('los demás son solo los que el mueble tiene, en orden', () => {
      const nombres = m.doc
        .getRoot()
        .listAnimations()
        .map((a) => a.getName());
      const esperados = MOVIMIENTOS.filter((mov) => {
        if (mov === 'puertas') return m.mueble.piezas.some((p) => p.apertura);
        if (mov === 'cajon') return m.mueble.piezas.some((p) => p.recorrido);
        return m.mueble.piezas.some((p) => p.desarme.some((v) => v !== 0));
      });
      expect(nombres).toEqual([CLIP_REPOSO, ...esperados]);
    });

    it('cada movimiento arranca en la pose de reposo, dura un segundo y llega a otro lado', () => {
      for (const anim of m.doc.getRoot().listAnimations().slice(1)) {
        for (const { canal, cuadros } of fotogramas(anim)) {
          const nodo = canal.getTargetNode();
          if (!nodo) throw new Error('Canal sin nodo');
          const reposo = canal.getTargetPath() === 'rotation' ? nodo.getRotation() : nodo.getTranslation();
          expect(cerca(cuadros[0], [...reposo])).toBe(true);
          expect(cerca(cuadros[cuadros.length - 1], cuadros[0])).toBe(false);
          const tiempos = canal.getSampler()?.getInput()?.getArray() ?? [];
          expect(tiempos[0]).toBe(0);
          expect(tiempos[tiempos.length - 1]).toBeCloseTo(1, 5);
        }
      }
    });
  });

  describe('tonos', () => {
    it('ofrece cerezo, nogal y roble como variantes, con el tono propio primero si lo tiene', () => {
      const ext = m.doc
        .getRoot()
        .listExtensionsUsed()
        .find((e) => e.extensionName === 'KHR_materials_variants') as KHRMaterialsVariants | undefined;
      expect(ext?.listVariants().map((v) => v.getName())).toEqual(tonosDe(m.mueble));
    });

    it('cada tono usa un material propio con su textura y color base blanco', () => {
      const tonos = tonosDe(m.mueble);
      let conTonos = 0;
      for (const mesh of m.doc.getRoot().listMeshes()) {
        for (const prim of mesh.listPrimitives()) {
          const lista = prim.getExtension<MappingList>('KHR_materials_variants');
          if (!lista) continue;
          conTonos++;
          const porTono = new Map<string, Material>();
          for (const mapping of lista.listMappings()) {
            const mat = mapping.getMaterial();
            if (!mat) throw new Error('Mapping sin material');
            for (const v of mapping.listVariants()) {
              // Cada variante tiene que apuntar al material de su propio tono, no al de otro
              expect(mat.getName()).toBe(`madera-${v.getName()}`);
              porTono.set(v.getName(), mat);
            }
          }
          expect([...porTono.keys()].sort()).toEqual([...tonos].sort());
          // La tienda muestra el material por defecto: tiene que ser el primer tono
          expect(prim.getMaterial()?.getName()).toBe(`madera-${tonos[0]}`);
          const mats = [...porTono.values()];
          expect(new Set(mats).size).toBe(tonos.length);
          const texturas = mats.map((mat) => mat.getBaseColorTexture());
          expect(texturas.every(Boolean)).toBe(true);
          expect(new Set(texturas).size).toBe(tonos.length);
          expect(new Set(texturas.map((t) => Buffer.from(t?.getImage() ?? []).toString('base64'))).size).toBe(
            tonos.length,
          );
        }
      }
      expect(conTonos).toBeGreaterThan(0);
    });

    it('la textura de cada tono tiene el color de ese tono y no el de otro', async () => {
      for (const tono of TONOS) {
        const mat = m.doc
          .getRoot()
          .listMaterials()
          .find((x) => x.getName() === `madera-${tono.nombre}`);
        const imagen = mat?.getBaseColorTexture()?.getImage();
        if (!imagen) continue; // el mueble puede no usar madera
        const { channels, data } = await sharp(Buffer.from(imagen)).removeAlpha().raw().toBuffer({ resolveWithObject: true }).then((r) => ({ channels: r.info.channels, data: r.data }));
        const media = [0, 0, 0];
        const pixeles = data.length / channels;
        for (let i = 0; i < data.length; i += channels) for (let c = 0; c < 3; c++) media[c] += data[i + c] / pixeles;
        const distancia = (hex: string) => {
          const n = Number.parseInt(hex.slice(1), 16);
          return Math.hypot(media[0] - (n >> 16), media[1] - ((n >> 8) & 255), media[2] - (n & 255));
        };
        const masCerca = [...TONOS].sort((a, b) => distancia(a.color) - distancia(b.color))[0];
        expect(masCerca.nombre).toBe(tono.nombre);
      }
    });

    it('el tono propio tiene la proporción de rojo, verde y azul de su color', async () => {
      const propio = m.mueble.tonoPropio;
      if (!propio) return;
      const imagen = m.doc
        .getRoot()
        .listMaterials()
        .find((x) => x.getName() === `madera-${propio}`)
        ?.getBaseColorTexture()
        ?.getImage();
      const { channels } = await sharp(Buffer.from(imagen ?? [])).stats();
      const [r, g, b] = channels.map((c) => c.mean);
      const n = Number.parseInt(TONOS_PROPIOS[propio].color.slice(1), 16);
      const [tr, tg, tb] = [n >> 16, (n >> 8) & 255, n & 255];
      expect(Math.abs(g / r - tg / tr)).toBeLessThan(0.05);
      expect(Math.abs(b / r - tb / tr)).toBeLessThan(0.08);
    });

    it('ningún material multiplica un color sobre su textura', () => {
      for (const mat of m.doc.getRoot().listMaterials()) {
        if (mat.getBaseColorTexture()) expect(mat.getBaseColorFactor()).toEqual([1, 1, 1, 1]);
      }
    });

    it('los nombres de los materiales no se repiten', () => {
      const nombres = m.doc
        .getRoot()
        .listMaterials()
        .map((x) => x.getName());
      expect(new Set(nombres).size).toBe(nombres.length);
    });
  });

  it('cada puerta es un nodo con el origen en la bisagra y gira sobre el eje Y', () => {
    const puertas = m.mueble.piezas.filter((p) => p.apertura);
    const clip = m.doc
      .getRoot()
      .listAnimations()
      .find((a) => a.getName() === 'puertas');
    for (const p of puertas) {
      const nodo = m.doc
        .getRoot()
        .listNodes()
        .find((n) => n.getName() === p.nombre);
      if (!nodo) throw new Error(`Falta el nodo ${p.nombre}`);
      const { min, max } = cajaLocal(nodo);
      // El origen cae sobre el canto de la bisagra declarada (los pernos asoman unos mm)
      expect(p.bisagra).toBeDefined();
      if (p.bisagra === 'izq') {
        expect(Math.abs(min[0])).toBeLessThan(0.01);
        expect(max[0]).toBeGreaterThan(0.2);
      } else {
        expect(Math.abs(max[0])).toBeLessThan(0.01);
        expect(min[0]).toBeLessThan(-0.2);
      }
      const giros = clip ? fotogramas(clip, nodo) : [];
      expect(giros).toHaveLength(1);
      expect(giros[0].canal.getTargetPath()).toBe('rotation');
      for (const [x, , z] of giros[0].cuadros) {
        expect(Math.abs(x)).toBeLessThan(1e-6);
        expect(Math.abs(z)).toBeLessThan(1e-6);
      }
    }
  });

  it('las puertas abren hacia el frente (+Z) y los cajones salen hacia el frente', () => {
    const animaciones = m.doc.getRoot().listAnimations();
    const clipPuertas = animaciones.find((a) => a.getName() === 'puertas');
    for (const p of m.mueble.piezas.filter((x) => x.apertura)) {
      const nodo = m.doc
        .getRoot()
        .listNodes()
        .find((n) => n.getName() === p.nombre);
      if (!nodo || !clipPuertas) throw new Error(`Falta el nodo o el clip de ${p.nombre}`);
      const { min, max } = cajaLocal(nodo);
      // Esquina libre: el canto opuesto a la bisagra, a mitad del espesor
      const esquina: [number, number, number] = [p.bisagra === 'izq' ? max[0] : min[0], 0, (min[2] + max[2]) / 2];
      const [q] = fotogramas(clipPuertas, nodo);
      const final = rotar(esquina, q.cuadros[q.cuadros.length - 1] as [number, number, number, number]);
      expect(final[2] - esquina[2]).toBeGreaterThan(0.1);
    }
    const clipCajon = animaciones.find((a) => a.getName() === 'cajon');
    for (const p of m.mueble.piezas.filter((x) => x.recorrido)) {
      const nodo = m.doc
        .getRoot()
        .listNodes()
        .find((n) => n.getName() === p.nombre);
      if (!nodo || !clipCajon) throw new Error(`Falta el nodo o el clip de ${p.nombre}`);
      const [t] = fotogramas(clipCajon, nodo);
      expect(t.cuadros[t.cuadros.length - 1][2]).toBeGreaterThan(nodo.getTranslation()[2]);
    }
  });

  it('armarlo dos veces da el mismo .glb, byte por byte', async () => {
    const otra = await armar(crear);
    expect(Buffer.from(otra.glb).equals(Buffer.from(m.glb))).toBe(true);
  });

  it('arranca cerrado, armado y apoyado en el piso', () => {
    for (const nodo of m.doc.getRoot().listNodes()) {
      expect(cerca([...nodo.getRotation()], [0, 0, 0, 1])).toBe(true);
      expect(cerca([...nodo.getScale()], [1, 1, 1])).toBe(true);
    }
    expect(caja(m.doc).min[1]).toBeCloseTo(0, 4);
  });

  it('trae solo el mueble: una escena, sin cámaras ni luces', () => {
    const root = m.doc.getRoot();
    expect(root.listScenes()).toHaveLength(1);
    expect(root.listCameras()).toHaveLength(0);
    expect(root.listExtensionsUsed().map((e) => e.extensionName)).toEqual(['KHR_materials_variants']);
  });

  describe('límites', () => {
    it(`pesa menos de ${LIMITES.bytes / 1024 / 1024} MB`, () => {
      expect(m.glb.byteLength).toBeLessThan(LIMITES.bytes);
    });

    it(`tiene menos de ${LIMITES.triangulos} triángulos`, () => {
      const { triangulos } = medir(m.doc);
      expect(triangulos).toBe(m.informe.info?.totalTriangleCount);
      expect(triangulos).toBeLessThan(LIMITES.triangulos);
    });

    it(`usa hasta ${LIMITES.materiales} materiales, ${LIMITES.transparentes} con transparencia`, () => {
      const { materiales, transparentes } = medir(m.doc);
      expect(materiales).toBeLessThanOrEqual(LIMITES.materiales);
      expect(transparentes).toBeLessThanOrEqual(LIMITES.transparentes);
      // Ni MASK ni texturas con alfa escondidas
      for (const mat of m.doc.getRoot().listMaterials()) expect(mat.getAlphaMode()).not.toBe('MASK');
    });

    it('usa un solo juego de UV', () => {
      expect(m.informe.info?.maxUVs).toBeLessThanOrEqual(1);
      for (const mesh of m.doc.getRoot().listMeshes()) {
        for (const prim of mesh.listPrimitives()) {
          for (const nombre of prim.listSemantics())
            expect(['POSITION', 'NORMAL', 'TANGENT', 'TEXCOORD_0']).toContain(nombre);
        }
      }
    });

    it(`las texturas miden hasta ${LIMITES.ladoTextura} px`, () => {
      const imagenes = (m.informe.info?.resources ?? []).filter((r) => r.image);
      expect(imagenes.length).toBe(m.doc.getRoot().listTextures().length);
      for (const r of imagenes) {
        expect(r.image?.width).toBeLessThanOrEqual(LIMITES.ladoTextura);
        expect(r.image?.height).toBeLessThanOrEqual(LIMITES.ladoTextura);
      }
    });
  });
});
