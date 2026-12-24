import { readFile } from 'node:fs/promises';
import {
  type Buffer as GltfBuffer,
  Document,
  ImageUtils,
  type Material,
  NodeIO,
  type Texture,
} from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsVariants, type MappingList } from '@gltf-transform/extensions';
import { getBounds } from '@gltf-transform/functions';
import { TARGET_MODEL_BYTES } from '@cva/shared';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';
import { ModelProcessor } from './model-processor.js';
import { ModelProcessingError } from './ports.js';

const sample = () => readFile(new URL('../../../prisma/seed-assets/sillon.glb', import.meta.url));

/** Vuelve a abrir el .glb resultante, tal como lo va a leer el visor. */
async function open(glb: Buffer): Promise<Document> {
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });
  return io.readBinary(new Uint8Array(glb));
}

/** Mide lo que realmente quedó guardado. */
async function measure(glb: Buffer) {
  const document = await open(glb);
  return getBounds(document.getRoot().listScenes()[0]);
}

async function toGlb(document: Document): Promise<Buffer> {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  return Buffer.from(await io.writeBinary(document));
}

/** Arma un documento vacío con una escena, listo para agregarle piezas. */
function createDocument() {
  const document = new Document();
  const buffer = document.createBuffer();
  const scene = document.createScene('escena');
  document.getRoot().setDefaultScene(scene);
  return { document, buffer, scene };
}

/** Agrega un cubo de 1 m con el material dado; `x` lo corre para que no se pisen. */
function addCube(document: Document, buffer: GltfBuffer, name: string, material: Material, x = 0) {
  // Las 8 esquinas del cubo, de a tres coordenadas (x, y, z).
  const corners = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1].map((value, index) =>
    index % 3 === 0 ? value + x : value,
  );
  // Dos triángulos por cara.
  const faces = [
    0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 6, 2, 3, 7, 6, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5,
  ];
  const uvs = [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1];
  const primitive = document
    .createPrimitive()
    .setAttribute(
      'POSITION',
      document.createAccessor().setType('VEC3').setArray(new Float32Array(corners)).setBuffer(buffer),
    )
    .setAttribute(
      'TEXCOORD_0',
      document.createAccessor().setType('VEC2').setArray(new Float32Array(uvs)).setBuffer(buffer),
    )
    .setIndices(document.createAccessor().setType('SCALAR').setArray(new Uint16Array(faces)).setBuffer(buffer))
    .setMaterial(material);
  const node = document.createNode(name).setMesh(document.createMesh(name).addPrimitive(primitive));
  document.getRoot().getDefaultScene()?.addChild(node);
  return { node, primitive };
}

/** Ruido determinístico: no se comprime casi nada, como una foto de madera real. */
async function noisePng(size: number, channels: 3 | 4): Promise<Uint8Array> {
  const pixels = Buffer.alloc(size * size * channels);
  let seed = 42;
  for (let i = 0; i < pixels.length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    pixels[i] = seed >>> 24;
  }
  return sharp(pixels, { raw: { width: size, height: size, channels } })
    .png()
    .toBuffer();
}

/**
 * Un vidrio que se va volviendo transparente de lado a lado. No puede ser de
 * un color liso: prune cambia esas texturas por un color fijo en el material.
 */
function transparentPng(size: number): Promise<Uint8Array> {
  const pixels = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    pixels.set([200, 230, 255, (i % size) % 256], i * 4);
  }
  return sharp(pixels, { raw: { width: size, height: size, channels: 4 } })
    .png()
    .toBuffer();
}

function texturedMaterial(document: Document, name: string, image: Uint8Array, alphaMode: 'OPAQUE' | 'BLEND' | 'MASK') {
  const texture = document.createTexture(name).setImage(image).setMimeType('image/png');
  return document.createMaterial(name).setBaseColorTexture(texture).setAlphaMode(alphaMode);
}

/** La textura base de un material del documento procesado, buscado por nombre. */
function baseColorOf(document: Document, materialName: string): Texture {
  const material = document
    .getRoot()
    .listMaterials()
    .find((candidate) => candidate.getName() === materialName);
  const texture = material?.getBaseColorTexture();
  if (!texture) throw new Error(`El material ${materialName} se quedó sin textura`);
  return texture;
}

function sizeOf(texture: Texture) {
  const image = texture.getImage();
  return image ? ImageUtils.getSize(image, texture.getMimeType()) : null;
}

const noTarget = { widthCm: null, depthCm: null, heightCm: null };

/** Codificar texturas de 2048 px tarda varios segundos, más con la máquina ocupada. */
const SLOW_TEST_MS = 30_000;

describe('ModelProcessor', () => {
  const processor = new ModelProcessor();

  it('escala el modelo al alto real y lo apoya centrado en el piso', async () => {
    const result = await processor.process(await sample(), { widthCm: 65, depthCm: 66, heightCm: 78 });
    expect(result.sizeCm.height).toBe(78);

    const { min, max } = await measure(result.glb);
    expect(max[1] - min[1]).toBeCloseTo(0.78, 2); // glTF mide en metros
    expect(min[1]).toBeCloseTo(0, 3); // apoyado en el piso
    expect((min[0] + max[0]) / 2).toBeCloseTo(0, 3); // centrado en X
    expect((min[2] + max[2]) / 2).toBeCloseTo(0, 3); // centrado en Z
  });

  it('avisa cuando las proporciones no coinciden con las medidas cargadas', async () => {
    const result = await processor.process(await sample(), { widthCm: 200, depthCm: 200, heightCm: 78 });
    expect(result.warning).toContain('proporciones');
  });

  it('sin medidas deja el tamaño original y no avisa nada', async () => {
    const result = await processor.process(await sample(), noTarget);
    expect(result.warning).toBeNull();
    expect(result.glb.toString('latin1', 0, 4)).toBe('glTF');
  });

  it('rechaza con un mensaje claro lo que no es un .glb', async () => {
    const notAModel = Buffer.from('esto es un archivo de texto cualquiera');
    await expect(processor.process(notAModel, { widthCm: 1, depthCm: 1, heightCm: 1 })).rejects.toThrow(
      ModelProcessingError,
    );
  });

  it('rechaza un .glb cortado', async () => {
    const truncated = (await sample()).subarray(0, 200);
    await expect(processor.process(truncated, noTarget)).rejects.toThrow(/dañado|válido/);
  });

  it('no fusiona materiales iguales que tienen distinto nombre', async () => {
    const { document, buffer } = createDocument();
    addCube(document, buffer, 'frente', document.createMaterial('madera').setBaseColorFactor([0.6, 0.4, 0.2, 1]));
    addCube(document, buffer, 'cajon', document.createMaterial('interior').setBaseColorFactor([0.6, 0.4, 0.2, 1]), 2);

    const result = await processor.process(await toGlb(document), noTarget);

    const names = (await open(result.glb))
      .getRoot()
      .listMaterials()
      .map((material) => material.getName());
    expect(names.sort()).toEqual(['interior', 'madera']);
  });

  it('conserva las animaciones', async () => {
    const { document, buffer } = createDocument();
    const { node } = addCube(document, buffer, 'puerta', document.createMaterial('madera'));
    const sampler = document
      .createAnimationSampler()
      .setInput(
        document
          .createAccessor()
          .setType('SCALAR')
          .setArray(new Float32Array([0, 1]))
          .setBuffer(buffer),
      )
      .setOutput(
        document
          .createAccessor()
          .setType('VEC3')
          .setArray(new Float32Array([0, 0, 0, 0, 0, 0.3]))
          .setBuffer(buffer),
      );
    const channel = document
      .createAnimationChannel()
      .setTargetNode(node)
      .setTargetPath('translation')
      .setSampler(sampler);
    document.createAnimation('abrir_puerta').addSampler(sampler).addChannel(channel);

    const result = await processor.process(await toGlb(document), noTarget);

    const animations = (await open(result.glb)).getRoot().listAnimations();
    expect(animations.map((animation) => animation.getName())).toEqual(['abrir_puerta']);
    const [processedChannel] = animations[0].listChannels();
    expect(processedChannel.getTargetNode()?.getName()).toBe('puerta');
    expect(processedChannel.getTargetPath()).toBe('translation');
    expect(processedChannel.getSampler()?.getInput()?.getCount()).toBe(2);
  });

  it('conserva las variantes y cada una sigue apuntando a su propio material', async () => {
    const { document, buffer } = createDocument();
    // Iguales salvo el nombre: justo el caso que dedup fusionaba.
    const roble = document.createMaterial('roble').setBaseColorFactor([0.5, 0.3, 0.1, 1]);
    const nogal = document.createMaterial('nogal').setBaseColorFactor([0.5, 0.3, 0.1, 1]);
    const { primitive } = addCube(document, buffer, 'mesa', roble);
    const variants = document.createExtension(KHRMaterialsVariants);
    const mappings = variants
      .createMappingList()
      .addMapping(variants.createMapping().setMaterial(roble).addVariant(variants.createVariant('Roble')))
      .addMapping(variants.createMapping().setMaterial(nogal).addVariant(variants.createVariant('Nogal')));
    primitive.setExtension('KHR_materials_variants', mappings);

    const result = await processor.process(await toGlb(document), noTarget);

    const processed = await open(result.glb);
    const extension = processed
      .getRoot()
      .listExtensionsUsed()
      .find((used): used is KHRMaterialsVariants => used instanceof KHRMaterialsVariants);
    expect(extension?.listVariants().map((variant) => variant.getName())).toEqual(['Roble', 'Nogal']);

    const [processedPrimitive] = processed.getRoot().listMeshes()[0].listPrimitives();
    const materialByVariant = new Map(
      (processedPrimitive.getExtension<MappingList>('KHR_materials_variants')?.listMappings() ?? []).flatMap(
        (mapping) => mapping.listVariants().map((variant) => [variant.getName(), mapping.getMaterial()] as const),
      ),
    );
    expect(materialByVariant.get('Roble')?.getName()).toBe('roble');
    expect(materialByVariant.get('Nogal')?.getName()).toBe('nogal');
    expect(materialByVariant.get('Roble')).not.toBe(materialByVariant.get('Nogal'));
  });

  it(
    'achica una textura opaca grande y la pasa a JPEG',
    async () => {
      const { document, buffer } = createDocument();
      addCube(document, buffer, 'tapa', texturedMaterial(document, 'madera', await noisePng(2048, 3), 'OPAQUE'));
      const input = await toGlb(document);

      const result = await processor.process(input, noTarget);

      expect(result.glb.length).toBeLessThan(input.length / 4);
      expect(result.glb.length).toBeLessThan(TARGET_MODEL_BYTES);
      expect(result.warning).toBeNull();
      const texture = baseColorOf(await open(result.glb), 'madera');
      expect(texture.getMimeType()).toBe('image/jpeg');
      expect(sizeOf(texture)).toEqual([1024, 1024]);
    },
    SLOW_TEST_MS,
  );

  it.each(['BLEND', 'MASK'] as const)(
    'deja en PNG (pero achicada) la textura de un material %s',
    async (alphaMode) => {
      const { document, buffer } = createDocument();
      addCube(document, buffer, 'puerta', texturedMaterial(document, 'vidrio', await transparentPng(2048), alphaMode));
      addCube(document, buffer, 'marco', texturedMaterial(document, 'madera', await noisePng(64, 3), 'OPAQUE'), 2);

      const result = await processor.process(await toGlb(document), noTarget);

      const processed = await open(result.glb);
      const glass = baseColorOf(processed, 'vidrio');
      expect(glass.getMimeType()).toBe('image/png');
      expect(sizeOf(glass)).toEqual([1024, 1024]);
      expect(baseColorOf(processed, 'madera').getMimeType()).toBe('image/jpeg');
    },
    SLOW_TEST_MS,
  );

  it(
    'no pasa a JPEG un normal map: lo achica pero lo deja en PNG',
    async () => {
      const { document, buffer } = createDocument();
      const material = texturedMaterial(document, 'madera', await noisePng(64, 3), 'OPAQUE').setNormalTexture(
        document.createTexture('relieve').setImage(await noisePng(2048, 3)).setMimeType('image/png'),
      );
      addCube(document, buffer, 'tapa', material);

      const result = await processor.process(await toGlb(document), noTarget);

      const processed = await open(result.glb);
      const normal = processed.getRoot().listMaterials()[0].getNormalTexture();
      expect(normal?.getMimeType()).toBe('image/png');
      expect(normal && sizeOf(normal)).toEqual([1024, 1024]);
      expect(baseColorOf(processed, 'madera').getMimeType()).toBe('image/jpeg');
    },
    SLOW_TEST_MS,
  );

  it(
    'respeta el alfa de un material que solo se usa desde una variante',
    async () => {
      const { document, buffer } = createDocument();
      const base = document.createMaterial('base').setBaseColorFactor([0.5, 0.3, 0.1, 1]);
      // Este material no está asignado por defecto a ninguna primitiva: solo lo referencia el mapping.
      const vidrio = texturedMaterial(document, 'vidrio', await transparentPng(2048), 'BLEND');
      const { primitive } = addCube(document, buffer, 'puerta', base);
      const variants = document.createExtension(KHRMaterialsVariants);
      const mappings = variants
        .createMappingList()
        .addMapping(variants.createMapping().setMaterial(vidrio).addVariant(variants.createVariant('Vidrio')));
      primitive.setExtension('KHR_materials_variants', mappings);

      const result = await processor.process(await toGlb(document), noTarget);

      const processed = await open(result.glb);
      const glass = baseColorOf(processed, 'vidrio');
      expect(glass.getMimeType()).toBe('image/png');
      expect(sizeOf(glass)).toEqual([1024, 1024]);
      const [processedPrimitive] = processed.getRoot().listMeshes()[0].listPrimitives();
      const [mapping] = processedPrimitive.getExtension<MappingList>('KHR_materials_variants')?.listMappings() ?? [];
      expect(mapping?.getMaterial()?.getName()).toBe('vidrio');
    },
    SLOW_TEST_MS,
  );

  it(
    'si después de comprimir sigue pesando más que el objetivo, solo avisa',
    async () => {
      const { document, buffer } = createDocument();
      // Una textura transparente con ruido no puede pasar a JPEG y queda pesada.
      addCube(document, buffer, 'vitral', texturedMaterial(document, 'vitral', await noisePng(1024, 4), 'BLEND'));

      const result = await processor.process(await toGlb(document), noTarget);

      expect(result.glb.length).toBeGreaterThan(TARGET_MODEL_BYTES);
      expect(result.warning).toContain('pesa');
      expect(result.glb.toString('latin1', 0, 4)).toBe('glTF');
    },
    SLOW_TEST_MS,
  );
});
