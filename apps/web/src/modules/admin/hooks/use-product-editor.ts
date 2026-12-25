'use client';

import {
  type CategoryDto,
  type ImageDto,
  type ProductAdminDto,
  productInputSchema,
  type ProductStatus,
} from '@cva/shared';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/browser-client';
import { useApiData, useAuth } from '@/shared/auth/auth-context';
import {
  addProductImage,
  ADMIN_PATHS,
  createAdminProduct,
  deleteProductImage,
  getAdminProduct,
  reorderProductImages,
  updateAdminProduct,
  uploadProductImage,
} from '../services/admin.client';

/** Ordered wizard steps for the admin product editor. */
export const STEPS = [
  { id: 'datos', label: '1. Datos' },
  { id: 'fotos', label: '2. Fotos' },
  { id: 'modelo', label: '3. Modelo 3D' },
  { id: 'publicar', label: '4. Vista previa y publicar' },
] as const;

/** Identifier of a step in the admin product editor wizard. */
export type StepId = (typeof STEPS)[number]['id'];

/** Controlled form field values for step 1 of the product editor. */
export interface ProductDataForm {
  name: string;
  categoryId: string;
  description: string;
  price: string;
  widthCm: string;
  depthCm: string;
  heightCm: string;
  woods: string;
  materials: string;
  featured: boolean;
}

/** Feedback banner message emitted by {@link useProductDataStep}. */
export interface ProductDataMessage {
  kind: 'ok' | 'error';
  text: string;
}

/**
 * Coordinates top-level state for the four-step admin product editor.
 *
 * @param id - Product ID or `'nuevo'` when creating a new product.
 * @returns Loaded product, categories list, active step state, and reload helper.
 */
export function useProductEditor(id: string) {
  const isNew = id === 'nuevo';
  const { api } = useAuth();
  const categories = useApiData<CategoryDto[]>(ADMIN_PATHS.categories);
  const [product, setProduct] = useState<ProductAdminDto | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [step, setStep] = useState<StepId>('datos');

  const reload = useCallback(async () => {
    if (isNew) return;
    try {
      setProduct(await getAdminProduct(api, id));
    } catch (cause) {
      setLoadError(errorMessage(cause));
    }
  }, [api, id, isNew]);

  useEffect(() => {
    void reload();
    // After creating a product, navigate with #fotos to continue on step 2.
    const hash = window.location.hash.slice(1);
    if (STEPS.some((item) => item.id === hash)) setStep(hash as StepId);
  }, [reload]);

  return { isNew, categories, product, setProduct, loadError, step, setStep, reload };
}

/**
 * Manages step 1 of the product editor: basic details form with shared Zod validation.
 *
 * @returns Form fields, saving flag, status message, field setters, and submit handler.
 */
export function useProductDataStep({
  product,
  onSaved,
}: {
  product: ProductAdminDto | null;
  onSaved(product: ProductAdminDto, created: boolean): void;
}) {
  const { api } = useAuth();
  const [form, setForm] = useState<ProductDataForm>({
    name: product?.name ?? '',
    categoryId: product?.category.id ?? '',
    description: product?.description ?? '',
    price: product?.price != null ? String(product.price) : '',
    widthCm: product?.widthCm != null ? String(product.widthCm) : '',
    depthCm: product?.depthCm != null ? String(product.depthCm) : '',
    heightCm: product?.heightCm != null ? String(product.heightCm) : '',
    woods: product?.woods.join(', ') ?? '',
    materials: product?.materials ?? '',
    featured: product?.featured ?? false,
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<ProductDataMessage | null>(null);

  const set = (key: keyof ProductDataForm) => (event: { target: { value: string } }) =>
    setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const setFeatured = (featured: boolean) => setForm((prev) => ({ ...prev, featured }));

  const number = (text: string) => (text.trim() === '' ? null : Number(text.replace(',', '.')));

  async function save(event?: FormEvent) {
    event?.preventDefault();
    const input = {
      name: form.name,
      categoryId: form.categoryId,
      description: form.description,
      price: number(form.price),
      widthCm: number(form.widthCm),
      depthCm: number(form.depthCm),
      heightCm: number(form.heightCm),
      woods: form.woods.split(',').map((wood) => wood.trim()).filter(Boolean),
      materials: form.materials,
      featured: form.featured,
    };
    // Same validation as the API (shared schema) to warn before submitting.
    const parsed = productInputSchema.omit({ status: true, slug: true }).safeParse(input);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setMessage({ kind: 'error', text: `Revisá "${issue.path.join('.')}": ${issue.message}` });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const saved = product
        ? await updateAdminProduct(api, product.id, parsed.data)
        : await createAdminProduct(api, parsed.data);
      onSaved(saved, !product);
      setMessage({ kind: 'ok', text: 'Datos guardados.' });
    } catch (cause) {
      setMessage({ kind: 'error', text: errorMessage(cause) });
    } finally {
      setSaving(false);
    }
  }

  return { form, saving, message, set, setFeatured, save };
}

/**
 * Manages step 2 of the product editor: uploading, reordering, and deleting product photos.
 *
 * @returns File input ref, upload progress, error message, and photo mutation handlers.
 */
export function useProductPhotosStep({
  product,
  onChange,
}: {
  product: ProductAdminDto;
  onChange(product: ProductAdminDto): void;
}) {
  const { api } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const setImages = (images: ImageDto[]) =>
    onChange({ ...product, images, coverUrl: images[0]?.url ?? product.modelAdmin?.posterUrl ?? null });

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    let images = product.images;
    try {
      for (const [index, file] of [...files].entries()) {
        setProgress(`Subiendo foto ${index + 1} de ${files.length}…`);
        const key = await uploadProductImage(api, product.id, file);
        images = [...images, await addProductImage(api, product.id, key)];
        setImages(images);
      }
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setProgress(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function run(action: () => Promise<ImageDto[]>) {
    setError(null);
    try {
      setImages(await action());
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  const move = (index: number, step: -1 | 1) => {
    const ids = product.images.map((image) => image.id);
    const [id] = ids.splice(index, 1);
    ids.splice(index + step, 0, id);
    return run(() => reorderProductImages(api, product.id, ids));
  };

  const remove = (image: ImageDto) =>
    run(async () => {
      await deleteProductImage(api, product.id, image.id);
      return product.images.filter((item) => item.id !== image.id);
    });

  return { inputRef, progress, error, add, move, remove };
}

/**
 * Manages step 4 of the product editor: readiness checklist and publication status toggling.
 *
 * @returns Busy flag, error message, readiness checks, public URL, and status setter.
 */
export function useProductPublishStep({
  product,
  onChange,
}: {
  product: ProductAdminDto;
  onChange(product: ProductAdminDto): void;
}) {
  const { api } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const modelStatus = product.modelAdmin?.status ?? null;

  const checks: [boolean, string, string][] = [
    [product.images.length > 0, 'Tiene al menos una foto', 'Sin fotos, la tarjeta del catálogo queda vacía'],
    [
      !!(product.widthCm && product.depthCm && product.heightCm),
      'Tiene las tres medidas',
      'Sin medidas, el modelo 3D no se ajusta al tamaño real',
    ],
    [
      !!product.model,
      'Tiene modelo 3D listo',
      modelStatus === 'error'
        ? 'El modelo 3D dio error: revisá el paso 3'
        : modelStatus
          ? 'El modelo 3D todavía se está procesando'
          : 'Sin modelo 3D se publica igual, solo con fotos',
    ],
  ];

  async function setStatus(status: ProductStatus) {
    setBusy(true);
    setError(null);
    try {
      onChange(await updateAdminProduct(api, product.id, { status }));
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  const publicUrl = `/muebles/${product.category.slug}/${product.slug}`;

  return { busy, error, checks, publicUrl, setStatus };
}
