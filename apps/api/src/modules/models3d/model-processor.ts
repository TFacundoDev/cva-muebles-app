import { type Document, Logger, NodeIO, type Scene } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, draco, getBounds, prune, textureCompress, weld } from '@gltf-transform/functions';
import { Injectable } from '@nestjs/common';
import { formatBytes, TARGET_MODEL_BYTES } from '@cva/shared';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { ModelProcessingError } from './ports.js';

/** Target real-world product dimensions in centimeters used to scale a 3D model. */
export interface TargetDimensions {
  widthCm: number | null;
  depthCm: number | null;
  heightCm: number | null;
}

/** Output of {@link ModelProcessor.process}. */
export interface ProcessedModel {
  glb: Buffer;
  /** Non-blocking warning surfaced to the owner in the admin panel. */
  warning: string | null;
  /** Final normalized model bounding box dimensions in centimeters. */
  sizeCm: { width: number; depth: number; height: number };
}

/** Allowed proportion drift between the model and the configured product dimensions. */
const PROPORTION_TOLERANCE = 0.15;

/** Maximum texture size: more than enough for viewing furniture on mobile. */
const TEXTURE_SIZE: [number, number] = [1024, 1024];

/**
 * Normalizes and optimizes raw `.glb` 3D models into centered, real-scale, compressed binaries.
 *
 * @remarks
 * Pure byte-in/byte-out processor decoupled from HTTP, storage, and database state.
 */
@Injectable()
export class ModelProcessor {
  private io: Promise<NodeIO> | null = null;

  private getIo(): Promise<NodeIO> {
    this.io ??= (async () =>
      new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
        'draco3d.decoder': await draco3d.createDecoderModule(),
        'draco3d.encoder': await draco3d.createEncoderModule(),
        'meshopt.decoder': MeshoptDecoder,
      }))();
    return this.io;
  }

  /**
   * Validates, scales, centers, and Draco/texture-compresses a raw `.glb` buffer.
   *
   * @param input - Raw `.glb` binary buffer.
   * @param target - Target product dimensions in centimeters for real-world scaling.
   * @returns Optimized `.glb` buffer, final dimensions, and any non-blocking warnings.
   * @throws `ModelProcessingError` if the input is not a valid `.glb` or has no visible meshes.
   */
  async process(input: Buffer, target: TargetDimensions): Promise<ProcessedModel> {
    // 1. Validate: .glb files start with the "glTF" magic bytes.
    if (input.length < 20 || input.toString('latin1', 0, 4) !== 'glTF') {
      throw new ModelProcessingError(
        'El archivo no es un .glb válido. Exportá el modelo en formato GLB (glTF binario).',
      );
    }
    const io = await this.getIo();
    let document: Document;
    try {
      document = await io.readBinary(new Uint8Array(input));
    } catch {
      throw new ModelProcessingError('No se pudo leer el modelo: el archivo .glb está dañado o incompleto.');
    }
    document.setLogger(new Logger(Logger.Verbosity.WARN));
    const root = document.getRoot();
    const scene = root.getDefaultScene() ?? root.listScenes()[0];
    if (!scene || root.listMeshes().length === 0) {
      throw new ModelProcessingError('El archivo no contiene ningún objeto 3D.');
    }

    // 2. Normalize: resting on the floor, centered, and scaled to real dimensions.
    const { warning: proportionWarning, sizeCm } = this.normalize(document, scene, target);

    // 3. Optimize: deduplicate, downscale textures, and compress geometry.
    await document.transform(
      // Identical materials with different names (e.g., wood and interior) represent
      // distinct parts for material variants: do not merge them.
      dedup({ keepUniqueNames: true }),
      prune(),
      weld(),
      // Convert opaque textures to JPEG, which is much smaller than PNG.
      // gltf-transform skips slots that require alpha (such as base color on BLEND
      // or MASK materials) so transparency is preserved. Normal maps are explicitly
      // excluded because JPEG introduces visible shading artifacts.
      textureCompress({
        encoder: sharp,
        targetFormat: 'jpeg',
        quality: 82,
        resize: TEXTURE_SIZE,
        slots: /^(?!normalTexture$)/,
      }),
      // Remaining textures (alpha, normal maps) keep their format, but are still resized.
      textureCompress({ encoder: sharp, formats: /png|webp|avif/, resize: TEXTURE_SIZE }),
      draco(),
    );
    const glb = Buffer.from(await io.writeBinary(document));

    const warnings = [proportionWarning];
    // Exceeding the target size only emits a warning: a scan may be larger and still work.
    if (glb.length > TARGET_MODEL_BYTES) {
      warnings.push(
        `El modelo pesa ${formatBytes(glb.length)} después de comprimirlo; puede tardar en cargar con datos móviles.`,
      );
    }
    return { glb, warning: warnings.filter(Boolean).join(' ') || null, sizeCm };
  }

  /**
   * Wraps all scene contents in a node that translates and scales them.
   * glTF uses meters and Y-up.
   */
  private normalize(
    document: Document,
    scene: Scene,
    target: TargetDimensions,
  ): { warning: string | null; sizeCm: ProcessedModel['sizeCm'] } {
    const { min, max } = getBounds(scene);
    const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
    if (!size.every((value) => Number.isFinite(value)) || size[1] <= 0) {
      throw new ModelProcessingError('No se pudo medir el modelo: no tiene geometría visible.');
    }

    // Derive scale from height, the least ambiguous dimension (the model
    // may be rotated, swapping width and depth).
    let scale = 1;
    if (target.heightCm) {
      scale = target.heightCm / 100 / size[1];
    } else if (target.widthCm || target.depthCm) {
      const biggestTarget = Math.max(target.widthCm ?? 0, target.depthCm ?? 0) / 100;
      scale = biggestTarget / Math.max(size[0], size[2]);
    }

    const centerX = (min[0] + max[0]) / 2;
    const centerZ = (min[2] + max[2]) / 2;
    const wrapper = document
      .createNode('normalizado')
      .setScale([scale, scale, scale])
      .setTranslation([-centerX * scale, -min[1] * scale, -centerZ * scale]);
    for (const child of scene.listChildren()) {
      scene.removeChild(child);
      wrapper.addChild(child);
    }
    scene.addChild(wrapper);

    const sizeCm = {
      width: Math.round(size[0] * scale * 100),
      height: Math.round(size[1] * scale * 100),
      depth: Math.round(size[2] * scale * 100),
    };

    let warning: string | null = null;
    if (target.heightCm && target.widthCm && target.depthCm) {
      // Compare sorted footprint dimensions so a 90° rotation does not trigger a mismatch.
      const model = [sizeCm.width, sizeCm.depth].sort((a, b) => a - b);
      const expected = [target.widthCm, target.depthCm].sort((a, b) => a - b);
      const differs = model.some(
        (value, index) => Math.abs(value - expected[index]) / expected[index] > PROPORTION_TOLERANCE,
      );
      if (differs) {
        warning =
          `Las proporciones del modelo no coinciden con las medidas cargadas: con ${target.heightCm} cm de alto, ` +
          `el modelo mide ${sizeCm.width} × ${sizeCm.depth} cm de base y el producto dice ` +
          `${target.widthCm} × ${target.depthCm} cm. Revisá las medidas o el modelo.`;
      }
    }
    return { warning, sizeCm };
  }
}
