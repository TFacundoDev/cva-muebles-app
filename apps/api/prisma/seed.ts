// Loads the workshop's real furniture (see seed-catalog.ts).
// Usage: pnpm db:seed            (no-op if categories already exist)
//        pnpm db:seed -- --force (deletes every product, category, and gallery photo, then reloads)
//
// Photos are not in git. They are read from SEED_PHOTOS_DIR, by default the
// "cva-muebles-fotos" folder next to the repository: one folder per product slug.
// A product gets its 3D model when tools/muebles-3d/salida/<slug>.glb exists.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { productInputSchema, slugify } from '@cva/shared';
import { PrismaPg } from '@prisma/adapter-pg';
import sharp from 'sharp';
import { loadEnv } from '../src/config/app-config.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import type { FileStorage } from '../src/infrastructure/storage/file-storage.port.js';
import { LocalStorage } from '../src/infrastructure/storage/local.storage.js';
import { R2Storage } from '../src/infrastructure/storage/r2.storage.js';
import { ModelProcessor } from '../src/modules/models3d/model-processor.js';
import { CATEGORIES, MAIN_WOOD, MEASURES_NOTE, materialsOf, PRODUCTS } from './seed-catalog.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const MODELS_DIR = join(HERE, '../../../tools/muebles-3d/salida');
const MAX_PHOTOS = 12;

/**
 * Finds every product's photos, sorted by file name: the first one is the cover.
 *
 * @param dir - Folder holding one subfolder per product slug.
 * @returns Photo paths by product slug.
 * @throws `Error` listing the products without photos.
 */
async function findPhotos(dir: string): Promise<Map<string, string[]>> {
  const photos = new Map<string, string[]>();
  for (const { slug } of PRODUCTS) {
    const files = await readdir(join(dir, slug)).catch(() => []);
    const images = files.filter((file) => /\.(jpe?g|png|webp)$/i.test(file)).sort();
    photos.set(
      slug,
      images.slice(0, MAX_PHOTOS).map((file) => join(dir, slug, file)),
    );
  }
  const missing = PRODUCTS.filter(({ slug }) => !photos.get(slug)?.length).map(({ slug }) => slug);
  if (missing.length) {
    throw new Error(`Faltan fotos en ${dir}: ${missing.join(', ')}. Indicá otra carpeta con SEED_PHOTOS_DIR`);
  }
  return photos;
}

/** Same conversion the API applies to photos uploaded from the panel. */
async function toWebp(file: string): Promise<Buffer> {
  return sharp(await readFile(file))
    .rotate()
    .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
}

async function main(): Promise<void> {
  const env = loadEnv();
  const force = process.argv.includes('--force');
  const prisma = new PrismaClient({
    adapter: new PrismaPg({
      connectionString: env.DATABASE_URL,
      ssl: env.DATABASE_SSL ? { rejectUnauthorized: false } : undefined,
    }),
  });
  const storage: FileStorage =
    env.STORAGE_DRIVER === 'r2'
      ? new R2Storage({
          accountId: env.R2_ACCOUNT_ID,
          accessKeyId: env.R2_ACCESS_KEY_ID,
          secretAccessKey: env.R2_SECRET_ACCESS_KEY,
          bucket: env.R2_BUCKET,
          publicUrl: env.R2_PUBLIC_URL,
        })
      : new LocalStorage({
          dir: env.STORAGE_LOCAL_DIR,
          publicApiUrl: env.PUBLIC_API_URL,
          signingSecret: env.UPLOAD_SIGNING_SECRET,
        });

  // Checked before deleting anything.
  const photos = await findPhotos(process.env.SEED_PHOTOS_DIR || join(HERE, '../../../../cva-muebles-fotos'));
  const staleFiles: (string | null)[] = [];

  try {
    if ((await prisma.category.count()) > 0) {
      if (!force) {
        console.log('La base ya tiene datos. Usá "pnpm db:seed -- --force" para volver a cargar.');
        return;
      }
      console.log('Borrando datos anteriores…');
      const [images, models, posts] = await Promise.all([
        prisma.productImage.findMany(),
        prisma.model3d.findMany(),
        prisma.galleryPost.findMany(),
      ]);
      staleFiles.push(
        ...images.map((image) => image.path),
        ...models.flatMap((model) => [model.glbPath, model.posterPath, model.originalPath, ...model.sourceImages]),
        ...posts.map((post) => post.imagePath),
      );
      await prisma.galleryPost.deleteMany();
      await prisma.product.deleteMany(); // images and models cascade
      await prisma.category.deleteMany();
      await prisma.profile.deleteMany({ where: { email: { endsWith: '@ejemplo.cva' } } });
    }

    const categoryIds = new Map<string, string>();
    for (const [index, name] of CATEGORIES.entries()) {
      const row = await prisma.category.create({ data: { name, slug: slugify(name), sortOrder: index } });
      categoryIds.set(name, row.id);
    }

    const processor = new ModelProcessor();
    let withModel = 0;
    for (const item of PRODUCTS) {
      const [widthCm, depthCm, heightCm] = item.size;
      const product = await prisma.product.create({
        data: productInputSchema.required({ slug: true }).parse({
          categoryId: categoryIds.get(item.category),
          name: item.name,
          slug: item.slug,
          description: `${item.description}\n\n${MEASURES_NOTE}`,
          materials: materialsOf(item),
          woods: [MAIN_WOOD],
          widthCm,
          depthCm,
          heightCm,
          status: 'published',
          featured: item.featured ?? false,
        }),
      });

      for (const [sortOrder, file] of (photos.get(item.slug) ?? []).entries()) {
        const path = `products/${product.id}/${randomUUID()}.webp`;
        await storage.write(path, await toWebp(file), 'image/webp');
        await prisma.productImage.create({ data: { productId: product.id, path, sortOrder } });
      }

      const modelFile = join(MODELS_DIR, `${item.slug}.glb`);
      const hasModel = existsSync(modelFile);
      if (hasModel) {
        withModel++;
        // Models go through the same processing pipeline as panel uploads.
        const result = await processor.process(await readFile(modelFile), { widthCm, depthCm, heightCm });
        const glbPath = `models/${product.id}/${randomUUID()}.glb`;
        await storage.write(glbPath, result.glb, 'model/gltf-binary');
        await prisma.model3d.create({
          data: {
            productId: product.id,
            source: 'custom',
            status: 'ready',
            glbPath,
            sizeBytes: result.glb.length,
            warning: result.warning,
            targetWidth: widthCm,
            targetDepth: depthCm,
            targetHeight: heightCm,
          },
        });
      }
      console.log(`  ✓ ${item.name}${hasModel ? ' (con modelo 3D)' : ''}`);
    }

    // Files of the deleted records, once the new ones are in place.
    for (const file of staleFiles) {
      if (file)
        await storage.remove(file).catch((error: Error) => console.warn(`No se pudo borrar ${file}: ${error.message}`));
    }

    console.log(`Listo: ${CATEGORIES.length} categorías y ${PRODUCTS.length} muebles, ${withModel} con modelo 3D.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
