import { z } from 'zod';
import { GALLERY_STATUSES, MAX_AI_IMAGES, MODEL_SOURCES, PRODUCT_STATUSES } from './constants.js';

// Validation schemas. Used by the API to validate incoming payloads
// and by the web app to validate forms before submission.

const slug = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Solo minúsculas, números y guiones');

const optionalCm = z.number().int().min(1).max(1000).nullable();

// Query params arrive as strings: "true"/"1" evaluates to true.
const queryBool = z
  .enum(['true', 'false', '1', '0'])
  .transform((v) => v === 'true' || v === '1')
  .optional();

const page = z.coerce.number().int().min(1).default(1);
const pageSize = z.coerce.number().int().min(1).max(60).default(24);

// ---------- Categories ----------
/** Validation schema for creating a furniture category. */
export const categoryInputSchema = z.object({
  name: z.string().trim().min(1, 'Poné un nombre').max(60),
  slug: slug.optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
});
/** Validated payload for creating a category. */
export type CategoryInput = z.infer<typeof categoryInputSchema>;

/** Validation schema for partially updating an existing category. */
export const categoryUpdateSchema = categoryInputSchema.partial();
/** Validated payload for updating a category. */
export type CategoryUpdate = z.infer<typeof categoryUpdateSchema>;

// ---------- Products ----------
/** Validation schema for creating a product in the catalog. */
export const productInputSchema = z.object({
  categoryId: z.string().min(1, 'Elegí una categoría'),
  name: z.string().trim().min(1, 'Poné un nombre').max(120),
  slug: slug.optional(),
  description: z.string().trim().max(4000).default(''),
  price: z.number().min(0).max(999_999_999).nullable().default(null),
  widthCm: optionalCm.default(null),
  depthCm: optionalCm.default(null),
  heightCm: optionalCm.default(null),
  woods: z.array(z.string().trim().min(1).max(40)).max(6).default([]),
  materials: z.string().trim().max(300).default(''),
  status: z.enum(PRODUCT_STATUSES).default('draft'),
  featured: z.boolean().default(false),
});
/** Validated payload for creating a product. */
export type ProductInput = z.infer<typeof productInputSchema>;

/** Validation schema for partially updating an existing product. */
export const productUpdateSchema = z.object({
  categoryId: z.string().min(1).optional(),
  name: z.string().trim().min(1).max(120).optional(),
  slug: slug.optional(),
  description: z.string().trim().max(4000).optional(),
  price: z.number().min(0).max(999_999_999).nullable().optional(),
  widthCm: optionalCm.optional(),
  depthCm: optionalCm.optional(),
  heightCm: optionalCm.optional(),
  woods: z.array(z.string().trim().min(1).max(40)).max(6).optional(),
  materials: z.string().trim().max(300).optional(),
  status: z.enum(PRODUCT_STATUSES).optional(),
  featured: z.boolean().optional(),
});
/** Validated payload for updating a product. */
export type ProductUpdate = z.infer<typeof productUpdateSchema>;

/** Validation schema for public catalog product search and filtering query parameters. */
export const productQuerySchema = z.object({
  category: z.string().trim().max(80).optional(),
  wood: z.string().trim().max(40).optional(),
  q: z.string().trim().max(80).optional(),
  featured: queryBool,
  with3d: queryBool,
  page,
  pageSize,
});
/** Validated public product query parameters. */
export type ProductQuery = z.infer<typeof productQuerySchema>;

/** Validation schema for admin product listing query parameters. */
export const adminProductQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  status: z.enum(PRODUCT_STATUSES).optional(),
  page,
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});
/** Validated admin product query parameters. */
export type AdminProductQuery = z.infer<typeof adminProductQuerySchema>;

// ---------- Uploads ----------
/** Validation schema for requesting a presigned file upload ticket. */
export const uploadRequestSchema = z.object({
  contentType: z.string().min(1).max(100),
  sizeBytes: z.number().int().min(1),
});
/** Validated file upload ticket request. */
export type UploadRequest = z.infer<typeof uploadRequestSchema>;

/** Validation schema for requesting a presigned 3D model or reference image upload ticket. */
export const modelUploadRequestSchema = uploadRequestSchema.extend({
  // "model" for the .glb; "image" for the photos used by AI generation.
  kind: z.enum(['model', 'image']).default('model'),
});
/** Validated 3D model upload ticket request. */
export type ModelUploadRequest = z.infer<typeof modelUploadRequestSchema>;

const storageKey = z
  .string()
  .min(1)
  .max(300)
  .regex(/^[a-zA-Z0-9/_.-]+$/, 'Clave de archivo inválida')
  .refine((k) => !k.includes('..'), 'Clave de archivo inválida');

/** Validation schema for confirming a previously uploaded storage object key. */
export const registerFileSchema = z.object({ key: storageKey });
/** Validated payload for registering an uploaded file key. */
export type RegisterFile = z.infer<typeof registerFileSchema>;

/** Validation schema for reordering a product's image list by ID. */
export const reorderImagesSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(40),
});
/** Validated payload for reordering product images. */
export type ReorderImages = z.infer<typeof reorderImagesSchema>;

// ---------- 3D Models ----------
/** Validation schema for registering a 3D model from a `.glb` key or AI reference images. */
export const registerModelSchema = z
  .object({
    source: z.enum(MODEL_SOURCES),
    key: storageKey.optional(),
    imageKeys: z.array(storageKey).min(1).max(MAX_AI_IMAGES).optional(),
  })
  .refine((v) => (v.source === 'ai' ? !!v.imageKeys?.length : !!v.key), {
    message: 'Falta el archivo del modelo o las fotos para generarlo',
  });
/** Validated payload for registering a product 3D model. */
export type RegisterModel = z.infer<typeof registerModelSchema>;

// ---------- Gallery ----------
/** Validation schema for submitting a customer photo to the gallery. */
export const galleryCreateSchema = z.object({
  key: storageKey,
  productId: z.string().min(1, 'Elegí el mueble'),
  caption: z.string().trim().max(200).default(''),
  consent: z.literal(true, 'Tenés que aceptar que se publique la foto'),
});
/** Validated payload for creating a gallery post. */
export type GalleryCreate = z.infer<typeof galleryCreateSchema>;

/** Validation schema for querying approved public gallery posts. */
export const galleryQuerySchema = z.object({
  productId: z.string().optional(),
  category: z.string().trim().max(80).optional(),
  page,
  pageSize,
});
/** Validated public gallery query parameters. */
export type GalleryQuery = z.infer<typeof galleryQuerySchema>;

/** Validation schema for querying gallery posts in the admin moderation queue. */
export const adminGalleryQuerySchema = z.object({
  status: z.enum(GALLERY_STATUSES).default('pending'),
  page,
  pageSize,
});
/** Validated admin gallery query parameters. */
export type AdminGalleryQuery = z.infer<typeof adminGalleryQuerySchema>;

/** Validation schema for updating the moderation status of a gallery post. */
export const galleryModerateSchema = z.object({
  status: z.enum(['approved', 'rejected', 'hidden']),
});
/** Validated payload for moderating a gallery post. */
export type GalleryModerate = z.infer<typeof galleryModerateSchema>;

// ---------- Store settings ----------
const text = (max: number) => z.string().trim().max(max);

/** Validation schema for the full storefront configuration settings. */
export const settingsSchema = z.object({
  storeName: text(60),
  tagline: text(80),
  whatsappNumber: z
    .string()
    .trim()
    .regex(/^\d{0,15}$/, 'Solo números, con código de país y sin signos. Ej: 5493794123456'),
  whatsappMessage: text(300),
  address: text(160),
  city: text(80),
  hours: text(160),
  mapEmbedUrl: z.union([z.literal(''), z.url().max(1000)]),
  mapLink: z.union([z.literal(''), z.url().max(1000)]),
  aboutTitle: text(100),
  aboutText: text(1500),
});
/** Storefront configuration settings. */
export type StoreSettings = z.infer<typeof settingsSchema>;

/** Validation schema for partially updating storefront configuration settings. */
export const settingsUpdateSchema = settingsSchema.partial();
/** Validated payload for updating storefront settings. */
export type SettingsUpdate = z.infer<typeof settingsUpdateSchema>;

/** Default fallback storefront settings used before store configuration is saved. */
export const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'CVA Muebles',
  tagline: 'Carpintería · Corrientes',
  whatsappNumber: '',
  whatsappMessage: 'Hola, me interesa {producto} ({link}). ¿Está disponible?',
  address: '',
  city: 'Corrientes Capital',
  hours: '',
  mapEmbedUrl: '',
  mapLink: '',
  aboutTitle: 'Madera trabajada con tiempo',
  aboutText: '',
};

// ---------- Profile ----------
const displayName = z
  .string()
  .trim()
  .min(2, 'Poné un nombre de al menos 2 caracteres')
  .max(80, 'El nombre no puede superar los 80 caracteres');

/** Validation schema for updating a user's profile display name. */
export const profileUpdateSchema = z.object({ displayName });
/** Validated payload for updating a user's profile. */
export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;

/** Validation schema for confirming an uploaded user avatar object key. */
export const avatarConfirmSchema = z.object({
  key: z.string().min(1),
});
/** Validated payload for confirming a user avatar upload. */
export type AvatarConfirm = z.infer<typeof avatarConfirmSchema>;

// ---------- Users (owner panel) ----------
const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Revisá el email'));

/** Validation schema for adding a user before their first sign-in. */
export const userCreateSchema = z.object({ displayName, email });
/** Validated payload for adding a user. */
export type UserCreate = z.infer<typeof userCreateSchema>;

/** Validation schema for editing a user from the owner panel. */
export const userUpdateSchema = userCreateSchema.partial();
/** Validated payload for editing a user. */
export type UserUpdate = z.infer<typeof userUpdateSchema>;
