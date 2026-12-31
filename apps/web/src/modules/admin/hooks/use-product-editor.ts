'use client';

import type { CategoryDto, ImageDto, ProductAdminDto, ProductStatus } from '@cva/shared';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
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
import {
  FIELD_LABELS,
  FIELD_ORDER,
  type FieldErrors,
  isFormDirty,
  type ProductDataForm,
  type ProductField,
  toForm,
  validateForm,
} from '../utils/product-form';

export type { ProductDataForm };

/** Ordered wizard steps for the admin product editor. */
export const STEPS = [
  { id: 'datos', label: 'Datos' },
  { id: 'fotos', label: 'Fotos' },
  { id: 'modelo', label: 'Modelo 3D' },
  { id: 'publicar', label: 'Publicar' },
] as const;

/** Identifier of a step in the admin product editor wizard. */
export type StepId = (typeof STEPS)[number]['id'];

/** Query parameter with how many photos failed to upload while creating the product. */
export const FAILED_PHOTOS_PARAM = 'sin-subir';

/** Feedback banner message emitted by {@link useProductDataStep}. */
export interface ProductDataMessage {
  kind: 'ok' | 'error';
  text: string;
}

/**
 * Coordinates top-level state for the four-step admin product editor.
 *
 * @param id - Product ID or `'nuevo'` when creating a new product.
 * @returns Loaded product, categories list, active step state, photos that failed to upload, and reload helper.
 */
export function useProductEditor(id: string) {
  const isNew = id === 'nuevo';
  const { api } = useAuth();
  const categories = useApiData<CategoryDto[]>(ADMIN_PATHS.categories);
  const [product, setProduct] = useState<ProductAdminDto | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [step, setStep] = useState<StepId>('datos');
  const [failedPhotos, setFailedPhotos] = useState(0);

  const reload = useCallback(async () => {
    if (isNew) return;
    try {
      setProduct(await getAdminProduct(api, id));
      setLoadError(null);
    } catch (cause) {
      setLoadError(errorMessage(cause));
    }
  }, [api, id, isNew]);

  useEffect(() => {
    void reload();
    // After creating a product, its page opens with the next step as the hash.
    const { hash: fragment, pathname, search } = window.location;
    const hash = fragment.slice(1);
    const failed = Number(new URLSearchParams(search).get(FAILED_PHOTOS_PARAM));
    if (failed > 0) {
      setFailedPhotos(failed);
      // Reported once: reloading the page should not repeat it.
      window.history.replaceState(null, '', `${pathname}${fragment}`);
    }
    // A product that is not saved yet only has the data step.
    if (!isNew && STEPS.some((item) => item.id === hash)) setStep(hash as StepId);
  }, [isNew, reload]);

  const goTo = (next: StepId) => {
    setStep(next);
    setFailedPhotos(0);
  };

  return { isNew, categories, product, setProduct, loadError, step, setStep: goTo, failedPhotos, reload };
}

/**
 * Manages step 1 of the product editor: basic details form with shared Zod validation.
 * The editor owns it so unsaved values survive step changes and feed the preview.
 *
 * @returns Form fields, errors, unsaved flag, field setters, and submit handler.
 */
export function useProductDataStep({
  product,
  onSaved,
}: {
  product: ProductAdminDto | null;
  /** The form stays in its saving state until this finishes. */
  onSaved(product: ProductAdminDto, created: boolean): void | Promise<void>;
}) {
  const { api } = useAuth();
  const [form, setForm] = useState<ProductDataForm>(() => toForm(product));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<ProductDataMessage | null>(null);

  const update = <K extends keyof ProductDataForm>(key: K, value: ProductDataForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setMessage(null);
  };

  const set = (key: keyof ProductDataForm) => (event: { target: { value: string } }) =>
    update(key, event.target.value);

  const setFeatured = (featured: boolean) => update('featured', featured);

  /** Saves the form. When a field is invalid, reports the first one so the view can focus it. */
  async function save(event?: FormEvent): Promise<{ ok: boolean; invalid?: ProductField }> {
    event?.preventDefault();
    // Same validation as the API (shared schema) to warn before submitting.
    const { data, errors: invalid } = validateForm(form);
    if (invalid) {
      const fields = FIELD_ORDER.filter((field) => invalid[field]);
      setErrors(invalid);
      setMessage({ kind: 'error', text: `Revisá: ${fields.map((field) => FIELD_LABELS[field]).join(', ')}.` });
      return { ok: false, invalid: fields[0] };
    }
    setErrors({});
    setSaving(true);
    setMessage(null);
    try {
      const saved = product ? await updateAdminProduct(api, product.id, data) : await createAdminProduct(api, data);
      // Shows the values as stored, unless the owner kept typing in the meantime.
      setForm((current) => (current === form ? toForm(saved) : current));
      await onSaved(saved, !product);
      setMessage({ kind: 'ok', text: 'Datos guardados.' });
      return { ok: true };
    } catch (cause) {
      setMessage({ kind: 'error', text: errorMessage(cause) });
      return { ok: false };
    } finally {
      setSaving(false);
    }
  }

  return { form, errors, dirty: isFormDirty(form, product), saving, message, set, setFeatured, save };
}

/**
 * Manages step 2 of the product editor: uploading, reordering, and deleting product photos.
 *
 * @returns Upload progress, error message, and photo mutation handlers.
 */
export function useProductPhotosStep({
  product,
  failedPhotos = 0,
  onChange,
}: {
  product: ProductAdminDto;
  /** Photos lost while creating the product, reported until the next change. */
  failedPhotos?: number;
  /** Receives an update to apply on the latest product, which may have changed during an upload. */
  onChange(update: (current: ProductAdminDto) => ProductAdminDto): void;
}) {
  const { api } = useAuth();
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState(() => {
    if (!failedPhotos) return null;
    return failedPhotos === 1
      ? 'Una foto no se pudo subir. Probá agregarla de nuevo.'
      : `${failedPhotos} fotos no se pudieron subir. Probá agregarlas de nuevo.`;
  });

  const updateImages = (update: (images: ImageDto[]) => ImageDto[]) =>
    onChange((current) => {
      const images = update(current.images);
      return { ...current, images, coverUrl: images[0]?.url ?? current.modelAdmin?.posterUrl ?? null };
    });

  async function add(files: File[]) {
    if (!files.length) return;
    setError(null);
    try {
      for (const [index, file] of files.entries()) {
        setProgress(`Subiendo foto ${index + 1} de ${files.length}…`);
        const key = await uploadProductImage(api, product.id, file);
        const added = await addProductImage(api, product.id, key);
        updateImages((images) => [...images, added]);
      }
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setProgress(null);
    }
  }

  async function run(action: () => Promise<(images: ImageDto[]) => ImageDto[]>) {
    setError(null);
    try {
      updateImages(await action());
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  const reorder = (ids: string[]) =>
    run(async () => {
      const ordered = await reorderProductImages(api, product.id, ids);
      return () => ordered;
    });

  const move = (index: number, step: -1 | 1) => {
    const ids = product.images.map((image) => image.id);
    const [id] = ids.splice(index, 1);
    ids.splice(index + step, 0, id);
    return reorder(ids);
  };

  const makeCover = (index: number) => {
    const ids = product.images.map((image) => image.id);
    ids.unshift(...ids.splice(index, 1));
    return reorder(ids);
  };

  const remove = (image: ImageDto) =>
    run(async () => {
      await deleteProductImage(api, product.id, image.id);
      return (images) => images.filter((item) => item.id !== image.id);
    });

  return { progress, error, add, move, makeCover, remove };
}

/**
 * Manages step 4 of the product editor: readiness checklist and publication status toggling.
 *
 * @returns Busy flag, error message, readiness checks, public URL, and status setter.
 */
export function useProductPublishStep({
  product,
  onChange,
  onBeforePublish,
}: {
  product: ProductAdminDto;
  onChange(product: ProductAdminDto): void;
  /** Saves pending changes. Resolves to `false` when they could not be saved, which cancels publishing. */
  onBeforePublish(): Promise<boolean>;
}) {
  const { api } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const modelStatus = product.modelAdmin?.status ?? null;

  // Done flag, message when done, message when pending, and the step that completes it.
  const checks: [boolean, string, string, StepId][] = [
    [product.images.length > 0, 'Tiene al menos una foto', 'Sin fotos, la tarjeta del catálogo queda vacía', 'fotos'],
    [
      !!(product.widthCm && product.depthCm && product.heightCm),
      'Tiene las tres medidas',
      'Sin medidas, el modelo 3D no se ajusta al tamaño real',
      'datos',
    ],
    [
      !!product.model,
      'Tiene modelo 3D listo',
      modelStatus === 'error'
        ? 'El modelo 3D dio error'
        : modelStatus
          ? 'El modelo 3D todavía se está procesando'
          : 'Sin modelo 3D se publica igual, solo con fotos',
      'modelo',
    ],
  ];

  async function setStatus(status: ProductStatus) {
    setBusy(true);
    setError(null);
    try {
      if (status === 'published' && !(await onBeforePublish())) return;
      onChange(await updateAdminProduct(api, product.id, { status }));
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, checks, setStatus };
}
