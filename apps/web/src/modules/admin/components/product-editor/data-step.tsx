'use client';

import type { CategoryDto } from '@cva/shared';
import Link from 'next/link';
import type { FormEvent, ReactNode } from 'react';
import { Notice } from '@/shared/ui/ui';
import type { useNewProductPhotos } from '../../hooks/use-new-product-photos';
import type { useProductDataStep } from '../../hooks/use-product-editor';
import { controlProps, Field } from './field';
import { PhotoGrid } from './photo-grid';
import { WoodsField } from './woods-field';

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card flex flex-col gap-4 p-4 md:p-5">
      <h2 className="text-[19px]">{title}</h2>
      {children}
    </section>
  );
}

/** Input with a fixed unit or currency sign inside its border. */
function Affixed({ prefix, suffix, children }: { prefix?: string; suffix?: string; children: ReactNode }) {
  return (
    <div className={`relative ${prefix ? '[&_input]:!pl-7' : '[&_input]:!pr-9 [&_input]:!pl-3'}`}>
      {children}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-[14px] text-muted ${prefix ? 'left-3' : 'right-3'}`}
      >
        {prefix ?? suffix}
      </span>
    </div>
  );
}

const MEASURES = [
  ['widthCm', 'Ancho'],
  ['depthCm', 'Profundidad'],
  ['heightCm', 'Alto'],
] as const;

/**
 * Editor step 1: basic details, dimensions, and product attributes. A new product also picks its photos here.
 *
 * @returns Product metadata form with field errors and a reachable save bar.
 */
export function DataStep({
  data,
  newPhotos,
  locked,
  categories,
}: {
  /** Form state, owned by the editor so it survives step changes. */
  data: ReturnType<typeof useProductDataStep>;
  /** Photos picked for a product that saving creates, or `null` when it already exists. */
  newPhotos: ReturnType<typeof useNewProductPhotos> | null;
  /** Blocks editing while a new product is created: the page then reopens with the stored values. */
  locked: boolean;
  /** Available categories for the product category selector. */
  categories: CategoryDto[];
}) {
  const { form, errors, saving, message, set, setFeatured, save } = data;

  async function submit(event: FormEvent) {
    const { invalid } = await save(event);
    if (invalid) document.getElementById(`p-${invalid}`)?.focus();
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="w-full max-w-[720px] [&_.field]:scroll-mb-40">
      <fieldset disabled={locked} className="flex min-w-0 flex-col gap-4">
        {categories.length === 0 && (
          <Notice>
            Primero creá al menos una categoría en{' '}
            <Link href="/admin/categorias" className="underline">
              Categorías
            </Link>
            .
          </Notice>
        )}

        <Card title="El mueble">
          <Field field="name" label="Nombre" errors={errors}>
            <input
              {...controlProps('name', errors)}
              required
              value={form.name}
              onChange={set('name')}
              maxLength={120}
              placeholder="Ej.: Ropero de 2 puertas"
              className="field"
            />
          </Field>
          <Field field="categoryId" label="Categoría" errors={errors}>
            <select
              {...controlProps('categoryId', errors)}
              required
              value={form.categoryId}
              onChange={set('categoryId')}
              className="field"
            >
              <option value="">Elegí una</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </Field>
          <Field field="description" label="Descripción" errors={errors}>
            <textarea
              {...controlProps('description', errors)}
              rows={4}
              value={form.description}
              onChange={set('description')}
              maxLength={4000}
              className="field"
            />
          </Field>
        </Card>

        {newPhotos && (
          <Card title="Fotos">
            <PhotoGrid
              images={newPhotos.photos}
              progress={saving ? (newPhotos.progress ?? 'Guardando…') : null}
              onAdd={newPhotos.add}
              onMove={(index, step) => newPhotos.place(index, index + step)}
              onCover={(index) => newPhotos.place(index, 0)}
              onDelete={(photo) => newPhotos.remove(photo.id)}
            />
          </Card>
        )}

        <Card title="Medidas">
          <div className="grid grid-cols-3 gap-2 md:gap-3">
            {MEASURES.map(([key, label]) => (
              <Field key={key} field={key} label={<span className="text-[13px]">{label}</span>} errors={errors}>
                <Affixed suffix="cm">
                  <input
                    {...controlProps(key, errors)}
                    inputMode="numeric"
                    value={form[key]}
                    onChange={set(key)}
                    className="field"
                  />
                </Affixed>
              </Field>
            ))}
          </div>
          <p className="text-[13px] text-muted">Con ellas el modelo 3D queda en tamaño real.</p>
        </Card>

        <Card title="Material y precio">
          <WoodsField value={form.woods} errors={errors} onChange={(value) => set('woods')({ target: { value } })} />
          <Field field="materials" label="Materiales y terminación" errors={errors}>
            <input
              {...controlProps('materials', errors)}
              value={form.materials}
              onChange={set('materials')}
              maxLength={300}
              placeholder="Principalmente eucalipto, mesada de granito"
              className="field"
            />
          </Field>
          <Field
            field="price"
            label={
              <>
                Precio <span className="font-normal text-muted">(opcional)</span>
              </>
            }
            errors={errors}
            hint="Vacío muestra “Consultar precio”."
          >
            <Affixed prefix="$">
              <input
                {...controlProps('price', errors)}
                inputMode="decimal"
                value={form.price}
                onChange={set('price')}
                className="field"
              />
            </Affixed>
          </Field>
        </Card>

        <button
          type="button"
          role="switch"
          aria-checked={form.featured}
          onClick={() => setFeatured(!form.featured)}
          className="card flex min-h-16 cursor-pointer items-center justify-between gap-3 p-4 text-left md:px-5"
        >
          <span className="flex flex-col">
            <span className="font-semibold">Destacado</span>
            <span className="text-[13px] text-muted">Aparece en la portada del inicio.</span>
          </span>
          <span
            aria-hidden="true"
            className={`flex h-7 w-12 flex-none rounded-full p-1 transition-colors ${form.featured ? 'justify-end bg-acc' : 'justify-start bg-line'}`}
          >
            <span className="h-5 w-5 rounded-full bg-white" />
          </span>
        </button>

        <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 -mx-4 flex flex-col gap-2 border-t border-line bg-panel px-4 py-3 md:-mx-9 md:px-9 lg:bottom-0 lg:mx-0 lg:px-0">
          {message && <Notice kind={message.kind}>{message.text}</Notice>}
          <button type="submit" disabled={saving} className="btn btn-primary !min-h-11 sm:self-start">
            {saving ? (newPhotos?.progress ?? 'Guardando…') : newPhotos ? 'Guardar y seguir' : 'Guardar datos'}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
