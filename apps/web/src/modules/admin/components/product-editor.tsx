'use client';

import type { CategoryDto, ProductAdminDto } from '@cva/shared';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { Notice, Spinner } from '@/shared/ui/ui';
import { useMediaQuery } from '../hooks/use-media-query';
import { useProductDataStep, useProductEditor } from '../hooks/use-product-editor';
import { useUnsavedWarning } from '../hooks/use-unsaved-warning';
import { toDraft } from '../utils/product-form';
import { ModelStep } from './model-step';
import { PreviewDialog } from './preview/preview-dialog';
import { PreviewPanel } from './preview/preview-panel';
import { DataStep } from './product-editor/data-step';
import { EditorHeader } from './product-editor/editor-header';
import { PhotosStep } from './product-editor/photos-step';
import { PublishStep } from './product-editor/publish-step';
import { Stepper } from './product-editor/stepper';

/**
 * Four-step product editor with a live storefront preview. An id of `"nuevo"` creates a new product.
 *
 * @returns Loading or error state, or the editor workspace.
 */
export function ProductEditor() {
  const { id } = useParams<{ id: string }>();
  const editor = useProductEditor(id);
  const { isNew, categories, product, loadError } = editor;

  if (loadError && !product) return <Notice kind="error">{loadError}</Notice>;
  if ((!isNew && !product) || categories.loading) return <Spinner />;

  return <Workspace {...editor} categories={categories.data ?? []} />;
}

/** Mounted once the product is loaded, so the form starts from its values. */
function Workspace({
  isNew,
  loadError,
  categories,
  product,
  setProduct,
  step,
  setStep,
  reload,
}: Omit<ReturnType<typeof useProductEditor>, 'categories'> & { categories: CategoryDto[] }) {
  const router = useRouter();
  const data = useProductDataStep({
    product,
    onSaved: (saved: ProductAdminDto, created: boolean) => {
      setProduct(saved);
      if (created) router.replace(`/admin/productos/${saved.id}#fotos`);
    },
  });
  const leave = useUnsavedWarning(data.dirty);

  /** Publishing shows the store what the preview shows, so pending changes are saved first. */
  async function saveBeforePublish(): Promise<boolean> {
    if (!data.dirty) return true;
    const { ok } = await data.save();
    if (!ok) setStep('datos');
    return ok;
  }

  // From `xl` up the preview sits beside the form; below, it opens on demand.
  const wide = useMediaQuery('(min-width: 1280px)');
  const [previewOpen, setPreviewOpen] = useState(false);
  const closePreview = useCallback(() => setPreviewOpen(false), []);
  const preview = {
    draft: toDraft(data.form, product, categories),
    createdAt: product?.createdAt,
    onFeature: () => data.setFeatured(true),
  };

  return (
    <div className="flex items-start gap-8">
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        <EditorHeader product={product} dirty={data.dirty} onPreview={() => setPreviewOpen(true)} />
        <Stepper step={step} product={product} onSelect={setStep} />
        {!product && <p className="text-[14px] text-muted">Guardá los datos para cargar fotos y el modelo 3D.</p>}

        {loadError && <Notice kind="error">{loadError}</Notice>}

        {step === 'datos' && (
          <DataStep
            data={data}
            isNew={!product}
            // Stays locked after the product exists, until its own page opens.
            locked={isNew && (data.saving || product !== null)}
            categories={categories}
          />
        )}
        {step === 'fotos' && product && (
          <PhotosStep
            product={product}
            onChange={(update) => setProduct((current) => current && update(current))}
            onNext={() => setStep('modelo')}
          />
        )}
        {step === 'modelo' && product && (
          <ModelStep product={product} onChange={reload} onNext={() => setStep('publicar')} />
        )}
        {step === 'publicar' && product && (
          <PublishStep
            product={product}
            dirty={data.dirty}
            onChange={setProduct}
            onBeforePublish={saveBeforePublish}
            onGoTo={setStep}
          />
        )}
      </div>

      {wide && (
        <aside aria-label="Vista previa" className="sticky top-6 h-[calc(100vh-48px)] w-[400px] flex-none">
          <PreviewPanel {...preview} />
        </aside>
      )}
      {!wide && previewOpen && <PreviewDialog {...preview} onClose={closePreview} />}
      <ConfirmDialog
        open={leave.open}
        title="Tenés cambios sin guardar"
        message="Si salís ahora, se pierden."
        confirmLabel="Salir sin guardar"
        cancelLabel="Seguir editando"
        onConfirm={leave.confirm}
        onCancel={leave.cancel}
      />
    </div>
  );
}
