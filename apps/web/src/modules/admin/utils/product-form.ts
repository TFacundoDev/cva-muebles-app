import {
  type CategoryDto,
  type ImageDto,
  type ProductAdminDto,
  type ProductDetailDto,
  productInputSchema,
  slugify,
} from '@cva/shared';

/** Controlled form field values for step 1 of the product editor. */
export interface ProductDataForm {
  name: string;
  categoryId: string;
  description: string;
  price: string;
  widthCm: string;
  depthCm: string;
  heightCm: string;
  /** Comma separated wood names; shown as chips. */
  woods: string;
  materials: string;
  featured: boolean;
}

/** Fields in the order they appear on screen. */
export const FIELD_ORDER = [
  'name',
  'categoryId',
  'description',
  'widthCm',
  'depthCm',
  'heightCm',
  'woods',
  'materials',
  'price',
] as const;

/** Form field that can carry a validation error. */
export type ProductField = (typeof FIELD_ORDER)[number];

/** Error message per invalid field. */
export type FieldErrors = Partial<Record<ProductField, string>>;

/** Spanish names used in messages instead of field paths. */
export const FIELD_LABELS: Record<ProductField, string> = {
  name: 'Nombre',
  categoryId: 'Categoría',
  description: 'Descripción',
  widthCm: 'Ancho',
  depthCm: 'Profundidad',
  heightCm: 'Alto',
  woods: 'Maderas',
  materials: 'Materiales',
  price: 'Precio',
};

const CM_MESSAGE = 'Un número entero entre 1 y 1000';

const FIELD_MESSAGES: Record<ProductField, string> = {
  name: 'Poné un nombre de hasta 120 letras',
  categoryId: 'Elegí una categoría',
  description: 'Hasta 4000 letras',
  widthCm: CM_MESSAGE,
  depthCm: CM_MESSAGE,
  heightCm: CM_MESSAGE,
  woods: 'Hasta 6 maderas de 40 letras cada una',
  materials: 'Hasta 300 letras',
  price: 'Poné un número desde 0, sin puntos',
};

/** Initial form values for an existing product, or empty ones for a new product. */
export function toForm(product: ProductAdminDto | null): ProductDataForm {
  const text = (value: number | null | undefined) => (value != null ? String(value) : '');
  return {
    name: product?.name ?? '',
    categoryId: product?.category.id ?? '',
    description: product?.description ?? '',
    price: text(product?.price),
    widthCm: text(product?.widthCm),
    depthCm: text(product?.depthCm),
    heightCm: text(product?.heightCm),
    woods: product?.woods.join(', ') ?? '',
    materials: product?.materials ?? '',
    featured: product?.featured ?? false,
  };
}

/** Whether the form differs from what is saved. */
export function isFormDirty(form: ProductDataForm, product: ProductAdminDto | null): boolean {
  const saved = toForm(product);
  return (Object.keys(saved) as (keyof ProductDataForm)[]).some((key) => saved[key] !== form[key]);
}

/** Splits the comma separated wood field into names. */
export function parseWoods(text: string): string[] {
  return text
    .split(',')
    .map((wood) => wood.trim())
    .filter(Boolean);
}

/** Appends the typed woods, skipping repeated names. */
export function addWoods(current: string, typed: string): string {
  const woods = parseWoods(current);
  for (const wood of parseWoods(typed)) {
    if (!woods.some((item) => item.toLowerCase() === wood.toLowerCase())) woods.push(wood);
  }
  return woods.join(', ');
}

const toNumber = (text: string) => (text.trim() === '' ? null : Number(text.replace(',', '.')));

/**
 * Validates the form with the same schema as the API.
 *
 * @param form - Current form values.
 * @returns The payload to send, or the error of each invalid field.
 */
export function validateForm(form: ProductDataForm) {
  const parsed = productInputSchema.omit({ status: true, slug: true }).safeParse({
    name: form.name,
    categoryId: form.categoryId,
    description: form.description,
    price: toNumber(form.price),
    widthCm: toNumber(form.widthCm),
    depthCm: toNumber(form.depthCm),
    heightCm: toNumber(form.heightCm),
    woods: parseWoods(form.woods),
    materials: form.materials,
    featured: form.featured,
  });
  if (parsed.success) return { data: parsed.data, errors: null };
  const errors: FieldErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0] as ProductField;
    errors[field] = FIELD_MESSAGES[field];
  }
  return { data: null, errors };
}

/**
 * Builds the product page data the store would receive if the form were saved and published.
 * Incomplete or invalid values fall back to what an empty product would show.
 *
 * @param newPhotos - Photos picked for a product that does not exist yet.
 * @returns Public product detail for the preview.
 */
export function toDraft(
  form: ProductDataForm,
  product: ProductAdminDto | null,
  categories: CategoryDto[],
  newPhotos: ImageDto[] = [],
): ProductDetailDto {
  const price = toNumber(form.price);
  const cm = (text: string) => {
    const value = toNumber(text);
    return value !== null && Number.isInteger(value) && value >= 1 && value <= 1000 ? value : null;
  };
  const category = categories.find((item) => item.id === form.categoryId);
  return {
    id: product?.id ?? 'nuevo',
    slug: product?.slug || slugify(form.name) || 'nuevo',
    name: form.name.trim() || 'Nombre del mueble',
    category: category
      ? { id: category.id, name: category.name, slug: category.slug }
      : { id: '', name: 'Sin categoría', slug: 'sin-categoria' },
    description: form.description.trim(),
    price: price !== null && price >= 0 && Number.isFinite(price) ? price : null,
    widthCm: cm(form.widthCm),
    depthCm: cm(form.depthCm),
    heightCm: cm(form.heightCm),
    woods: parseWoods(form.woods),
    materials: form.materials.trim(),
    featured: form.featured,
    status: 'published',
    images: product?.images ?? newPhotos.map(({ id, url, sortOrder }) => ({ id, url, sortOrder })),
    coverUrl: product ? product.coverUrl : (newPhotos[0]?.url ?? null),
    has3d: !!product?.model,
    model: product?.model ?? null,
  };
}
