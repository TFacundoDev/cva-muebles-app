import {
  type Accessor,
  Document,
  type Material,
  NodeIO,
  type Node as NodoGltf,
  TextureInfo,
} from '@gltf-transform/core';
import { KHRMaterialsVariants } from '@gltf-transform/extensions';
import type { BufferGeometry } from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CLIP_REPOSO } from './contrato.js';
import type { ClaveMaterial, Mueble, Pieza, Vec3 } from './modelo.js';
import { type Catalogo, type DefMaterial, definicionesDe } from './piezas/materiales.js';

/** Cada clip va de cerrado (t = 0) a abierto (t = 1 s): el visor lo puede pasar al revés para cerrar. */
const DURACION = 1;
const PASOS = 8;
/** Arranca y frena suave, como una puerta de verdad. */
const suave = (t: number) => t * t * (3 - 2 * t);

/**
 * Creates a glTF-Transform `NodeIO` instance configured with `KHRMaterialsVariants`.
 *
 * @returns Configured `NodeIO` reader/writer.
 */
export function crearIO(): NodeIO {
  return new NodeIO().registerExtensions([KHRMaterialsVariants]);
}

/**
 * Assembles a complete glTF document for a furniture model, including merged meshes,
 * material variants, and interaction animations.
 *
 * @param mueble - Furniture definition containing named parts and local meshes.
 * @param catalogo - Material and texture catalog used to resolve part material keys.
 * @returns Assembled glTF-Transform `Document`.
 * @throws Error if a referenced material or variant is missing, or if geometry merging fails.
 */
export function armarDocumento(mueble: Mueble, catalogo: Catalogo): Document {
  const doc = new Document();
  doc.getRoot().getAsset().generator = '@cva/muebles-3d';
  const buffer = doc.createBuffer();
  const variantes = doc.createExtension(KHRMaterialsVariants);

  const materiales = crearMateriales(doc, catalogo, mueble);
  const variantePorNombre = new Map<string, ReturnType<typeof variantes.createVariant>>();
  for (const def of definicionesDe(catalogo, 'madera', mueble)) {
    if (def.variante && materiales.has('madera')) {
      variantePorNombre.set(def.variante, variantes.createVariant(def.variante));
    }
  }

  const raiz = doc.createNode(mueble.nombre);
  const escena = doc.createScene(mueble.nombre).addChild(raiz);
  doc.getRoot().setDefaultScene(escena);

  const nodos = new Map<Pieza, NodoGltf>();
  for (const pieza of mueble.piezas) {
    const nodo = doc.createNode(pieza.nombre).setTranslation(pieza.posicion);
    const mesh = doc.createMesh(pieza.nombre);
    for (const [clave, geometrias] of agruparPorMaterial(pieza)) {
      const mats = materiales.get(clave);
      if (!mats) throw new Error(`Falta el material ${clave}`);
      const prim = crearPrimitiva(doc, geometrias, mats[0].def);
      prim.setMaterial(mats[0].material);
      if (mats.length > 1) {
        // Cada tono apunta a su propio material: el visor cambia de textura, no de color
        const lista = variantes.createMappingList();
        for (const { def, material } of mats) {
          const variante = def.variante ? variantePorNombre.get(def.variante) : undefined;
          if (!variante) throw new Error(`El material ${def.nombre} no tiene variante`);
          lista.addMapping(variantes.createMapping().setMaterial(material).addVariant(variante));
        }
        prim.setExtension('KHR_materials_variants', lista);
      }
      mesh.addPrimitive(prim);
    }
    nodo.setMesh(mesh);
    raiz.addChild(nodo);
    nodos.set(pieza, nodo);
  }

  for (const accessor of doc.getRoot().listAccessors()) accessor.setBuffer(buffer);
  crearAnimaciones(doc, raiz, nodos, buffer);
  return doc;
}

/**
 * Serializes a furniture model and its material catalog into a binary `.glb` buffer.
 *
 * @param mueble - Furniture definition to export.
 * @param catalogo - Material and texture catalog.
 * @returns Binary `.glb` payload.
 */
export async function exportarGlb(mueble: Mueble, catalogo: Catalogo): Promise<Uint8Array> {
  return crearIO().writeBinary(armarDocumento(mueble, catalogo));
}

/* ---------- Materiales ---------- */

const ORDEN_MATERIALES: ClaveMaterial[] = ['madera', 'interior', 'terciado', 'junta', 'granito', 'vidrio', 'metal'];

interface MaterialCreado {
  def: DefMaterial;
  material: Material;
}

/** Crea solo los materiales que el mueble usa, para no cargar texturas de más. */
function crearMateriales(doc: Document, catalogo: Catalogo, mueble: Mueble): Map<ClaveMaterial, MaterialCreado[]> {
  const usados = new Set(mueble.piezas.flatMap((p) => p.mallas.map((m) => m.material)));
  const salida = new Map<ClaveMaterial, MaterialCreado[]>();
  for (const clave of ORDEN_MATERIALES) {
    if (!usados.has(clave)) continue;
    salida.set(
      clave,
      definicionesDe(catalogo, clave, mueble).map((def) => ({ def, material: crearMaterial(doc, def) })),
    );
  }
  return salida;
}

function crearMaterial(doc: Document, def: DefMaterial): Material {
  const m = doc
    .createMaterial(def.nombre)
    .setMetallicFactor(def.metal)
    .setRoughnessFactor(def.rugosidad)
    .setDoubleSided(def.dobleCara ?? false);
  if (def.textura) {
    // Color blanco: el tono viene en la textura (el AR del iPhone ignora el color multiplicado)
    m.setBaseColorFactor([1, 1, 1, 1]);
    const t = doc.createTexture(def.nombre).setImage(def.textura.datos).setMimeType(def.textura.tipo);
    m.setBaseColorTexture(t);
    filtrar(m.getBaseColorTextureInfo());
  } else if (def.color) {
    m.setBaseColorFactor(def.color);
  }
  if (def.normal) {
    const t = doc.createTexture(`${def.nombre}-normal`).setImage(def.normal.datos).setMimeType(def.normal.tipo);
    m.setNormalTexture(t);
    filtrar(m.getNormalTextureInfo());
  }
  if (def.transparente) m.setAlphaMode('BLEND');
  return m;
}

function filtrar(info: TextureInfo | null): void {
  info?.setMinFilter(TextureInfo.MinFilter.LINEAR_MIPMAP_LINEAR).setMagFilter(TextureInfo.MagFilter.LINEAR);
}

/* ---------- Geometría ---------- */

function agruparPorMaterial(pieza: Pieza): Map<ClaveMaterial, BufferGeometry[]> {
  const grupos = new Map<ClaveMaterial, BufferGeometry[]>();
  for (const { geometria, material } of pieza.mallas) {
    const lista = grupos.get(material) ?? [];
    lista.push(geometria);
    grupos.set(material, lista);
  }
  return grupos;
}

/**
 * Une las geometrías de un material en una sola primitiva y suelda los vértices
 * repetidos: menos llamadas de dibujo y bastante menos peso que exportarlas sueltas.
 */
function crearPrimitiva(doc: Document, geometrias: BufferGeometry[], def: DefMaterial) {
  const conUV = def.usaUV;
  const atributos = conUV ? ['position', 'normal', 'uv'] : ['position', 'normal'];
  const limpias = geometrias.map((g) => {
    const c = g.index ? g.toNonIndexed() : g.clone();
    for (const nombre of Object.keys(c.attributes)) if (!atributos.includes(nombre)) c.deleteAttribute(nombre);
    c.clearGroups();
    return c;
  });
  const unida = mergeGeometries(limpias, false);
  if (!unida) throw new Error('No se pudieron unir las geometrías');
  const geo = mergeVertices(unida, 1e-5);
  const posicion = geo.getAttribute('position');
  const normal = geo.getAttribute('normal');
  sacarDegenerados(geo);

  const normales = new Float32Array(normal.array);
  for (let i = 0; i < normales.length; i += 3) {
    const largo = Math.hypot(normales[i], normales[i + 1], normales[i + 2]) || 1;
    normales[i] /= largo;
    normales[i + 1] /= largo;
    normales[i + 2] /= largo;
  }

  const indices = geo.index?.array;
  if (!indices) throw new Error('La geometría soldada no tiene índices');
  const indicesGltf = posicion.count <= 65535 ? Uint16Array.from(indices) : Uint32Array.from(indices);

  const prim = doc
    .createPrimitive()
    .setAttribute('POSITION', accesor(doc, new Float32Array(posicion.array), 'VEC3'))
    .setAttribute('NORMAL', accesor(doc, normales, 'VEC3'))
    .setIndices(doc.createAccessor().setArray(indicesGltf).setType('SCALAR'));
  if (conUV) {
    const uv = geo.getAttribute('uv');
    // glTF cuenta v desde arriba; Three.js desde abajo
    const uvs = new Float32Array(uv.array);
    for (let i = 1; i < uvs.length; i += 2) uvs[i] = 1 - uvs[i];
    prim.setAttribute('TEXCOORD_0', accesor(doc, uvs, 'VEC2'));
  }
  if (def.normal) {
    // Con mapa de normales van las tangentes: si no, cada visor las inventa a su manera
    geo.computeTangents();
    const tangentes = new Float32Array(geo.getAttribute('tangent').array);
    // Al dar vuelta v (arriba) se invierte la bitangente
    for (let i = 3; i < tangentes.length; i += 4) tangentes[i] = -tangentes[i];
    prim.setAttribute('TANGENT', accesor(doc, tangentes, 'VEC4'));
  }
  return prim;
}

/**
 * Saca los triángulos sin superficie, como los que cierran los polos de un torneado.
 * No se ven y el validador los marca.
 */
function sacarDegenerados(geo: BufferGeometry): void {
  const indices = geo.index;
  if (!indices) return;
  const p = geo.getAttribute('position');
  const quedan: number[] = [];
  const v = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)];
  for (let t = 0; t < indices.count; t += 3) {
    const [a, b, c] = [indices.getX(t), indices.getX(t + 1), indices.getX(t + 2)];
    const [pa, pb, pc] = [v(a), v(b), v(c)];
    const u = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]];
    const w = [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]];
    const area = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]);
    if (area > 1e-12) quedan.push(a, b, c);
  }
  geo.setIndex(quedan);
}

function accesor(doc: Document, datos: Float32Array<ArrayBuffer>, tipo: 'VEC2' | 'VEC3' | 'VEC4' | 'SCALAR'): Accessor {
  return doc.createAccessor().setArray(datos).setType(tipo);
}

/* ---------- Animaciones ---------- */

function crearAnimaciones(
  doc: Document,
  raiz: NodoGltf,
  nodos: Map<Pieza, NodoGltf>,
  buffer: ReturnType<Document['createBuffer']>,
) {
  const tiempos = Float32Array.from({ length: PASOS + 1 }, (_, i) => (i / PASOS) * DURACION);
  const entrada = doc.createAccessor('tiempos').setArray(tiempos).setType('SCALAR').setBuffer(buffer);

  const clip = (nombre: string) => doc.createAnimation(nombre);
  const canal = (
    anim: ReturnType<Document['createAnimation']>,
    nodo: NodoGltf,
    camino: 'translation' | 'rotation',
    valor: (s: number) => number[],
  ) => {
    const salida = new Float32Array(tiempos.length * (camino === 'rotation' ? 4 : 3));
    tiempos.forEach((t, i) => {
      salida.set(valor(suave(t / DURACION)), i * (camino === 'rotation' ? 4 : 3));
    });
    const sampler = doc
      .createAnimationSampler()
      .setInput(entrada)
      .setOutput(
        doc
          .createAccessor()
          .setArray(salida)
          .setType(camino === 'rotation' ? 'VEC4' : 'VEC3')
          .setBuffer(buffer),
      )
      .setInterpolation('LINEAR');
    anim
      .addSampler(sampler)
      .addChannel(doc.createAnimationChannel().setTargetNode(nodo).setTargetPath(camino).setSampler(sampler));
  };
  const mas = (a: Vec3, b: Vec3, s: number) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
  const piezas = [...nodos.entries()];

  // Primero el clip quieto: Scene Viewer repite en bucle el primero del archivo
  canal(clip(CLIP_REPOSO), raiz, 'translation', () => [0, 0, 0]);

  const puertas = piezas.filter(([p]) => p.apertura);
  if (puertas.length) {
    const anim = clip('puertas');
    for (const [p, nodo] of puertas) {
      const a = p.apertura ?? 0;
      canal(anim, nodo, 'rotation', (s) => [0, Math.sin((a * s) / 2), 0, Math.cos((a * s) / 2)]);
    }
  }

  const cajones = piezas.filter(([p]) => p.recorrido);
  if (cajones.length) {
    const anim = clip('cajon');
    for (const [p, nodo] of cajones)
      canal(anim, nodo, 'translation', (s) => mas(p.posicion, [0, 0, p.recorrido ?? 0], s));
  }

  const sueltas = piezas.filter(([p]) => p.desarme.some((v) => v !== 0));
  if (sueltas.length) {
    const anim = clip('desarmar');
    for (const [p, nodo] of sueltas) canal(anim, nodo, 'translation', (s) => mas(p.posicion, p.desarme, s));
  }
}
