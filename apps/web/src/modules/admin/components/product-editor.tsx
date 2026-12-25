'use client';

import { PRODUCT_STATUS_LABELS } from '@cva/shared';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Icon, Notice, Spinner } from '@/shared/ui/ui';
import { STEPS, useProductEditor } from '../hooks/use-product-editor';
import { ModelBadge } from './model-badge';
import { ModelStep } from './model-step';
import { DataStep } from './product-editor/data-step';
import { PhotosStep } from './product-editor/photos-step';
import { PublishStep } from './product-editor/publish-step';

/**
 * Four-step product editor. An id of `"nuevo"` creates a new product.
 *
 * @returns Product editor header, step tabs, and active step form.
 */
export function ProductEditor() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { isNew, categories, product, setProduct, loadError, step, setStep, reload } = useProductEditor(id);

  if (loadError) return <Notice kind="error">{loadError}</Notice>;
  if ((!isNew && !product) || categories.loading) return <Spinner />;

  return (
    <>
      <div className="flex flex-col gap-2">
        <Link href="/admin/productos" className="flex items-center gap-1 text-[14px] text-acc hover:underline">
          <Icon name="left" size={16} /> Productos
        </Link>
        <h1 className="text-[30px] md:text-[40px]">{product?.name ?? 'Nuevo producto'}</h1>
        {product && (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-muted">
            {PRODUCT_STATUS_LABELS[product.status]}
            <ModelBadge status={product.modelAdmin?.status ?? null} />
          </p>
        )}
      </div>

      <div className="hscroll" role="tablist" aria-label="Pasos">
        {STEPS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={step === item.id}
            disabled={isNew && item.id !== 'datos'}
            onClick={() => setStep(item.id)}
            className={`pill disabled:cursor-not-allowed disabled:opacity-40 ${step === item.id ? 'pill-active' : ''}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {isNew && <p className="text-[14px] text-muted">Guardá los datos para poder cargar fotos y el modelo 3D.</p>}

      {step === 'datos' && (
        <DataStep
          product={product}
          categories={categories.data ?? []}
          onSaved={(saved, created) => {
            setProduct(saved);
            if (created) router.replace(`/admin/productos/${saved.id}#fotos`);
          }}
        />
      )}
      {step === 'fotos' && product && <PhotosStep product={product} onChange={setProduct} onNext={() => setStep('modelo')} />}
      {step === 'modelo' && product && <ModelStep product={product} onChange={reload} onNext={() => setStep('publicar')} />}
      {step === 'publicar' && product && <PublishStep product={product} onChange={setProduct} />}
    </>
  );
}
