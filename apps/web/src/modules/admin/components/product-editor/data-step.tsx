'use client';

import type { CategoryDto, ProductAdminDto } from '@cva/shared';
import Link from 'next/link';
import { Notice } from '@/shared/ui/ui';
import { useProductDataStep } from '../../hooks/use-product-editor';

/**
 * Editor step 1: basic details, dimensions, and product attributes.
 *
 * @returns Product metadata form with validation feedback and save button.
 */
export function DataStep({
  product,
  categories,
  onSaved,
}: {
  /** Existing product to edit, or `null` when creating a new product. */
  product: ProductAdminDto | null;
  /** Available categories for the product category selector. */
  categories: CategoryDto[];
  /** Callback invoked after saving, indicating whether the product was newly created. */
  onSaved(product: ProductAdminDto, created: boolean): void;
}) {
  const { form, saving, message, set, setFeatured, save } = useProductDataStep({ product, onSaved });

  return (
    <form onSubmit={(event) => void save(event)} className="flex max-w-[720px] flex-col gap-5">
      {categories.length === 0 && (
        <Notice>
          Primero creá al menos una categoría en{' '}
          <Link href="/admin/categorias" className="underline">
            Categorías
          </Link>
          .
        </Notice>
      )}
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <div>
          <label htmlFor="p-nombre" className="label">Nombre</label>
          <input id="p-nombre" required value={form.name} onChange={set('name')} maxLength={120} placeholder="Ej.: Sillón Algarrobo" className="field" />
        </div>
        <div>
          <label htmlFor="p-categoria" className="label">Categoría</label>
          <select id="p-categoria" required value={form.categoryId} onChange={set('categoryId')} className="field">
            <option value="">Elegí una</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="p-descripcion" className="label">Descripción</label>
        <textarea id="p-descripcion" rows={4} value={form.description} onChange={set('description')} maxLength={4000} className="field" />
      </div>

      <fieldset>
        <legend className="label">Medidas en centímetros</legend>
        <div className="grid grid-cols-3 gap-3">
          {(
            [
              ['widthCm', 'Ancho'],
              ['depthCm', 'Profundidad'],
              ['heightCm', 'Alto'],
            ] as const
          ).map(([key, label]) => (
            <div key={key}>
              <label htmlFor={`p-${key}`} className="mb-1 block text-[13px] text-muted">
                {label}
              </label>
              <input id={`p-${key}`} type="number" min={1} max={1000} step={1} inputMode="numeric" value={form[key]} onChange={set(key)} className="field" />
            </div>
          ))}
        </div>
        <p className="hint">
          Importan: con estas medidas se ajusta el modelo 3D al tamaño real, para que en la realidad aumentada el
          mueble se vea del tamaño que tiene.
        </p>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="p-maderas" className="label">Maderas</label>
          <input id="p-maderas" value={form.woods} onChange={set('woods')} placeholder="Algarrobo, Lapacho" className="field" />
          <p className="hint">Separadas por coma. Sirven para el filtro del catálogo.</p>
        </div>
        <div>
          <label htmlFor="p-precio" className="label">
            Precio <span className="font-normal text-muted">(opcional)</span>
          </label>
          <input id="p-precio" type="number" min={0} step="any" inputMode="decimal" value={form.price} onChange={set('price')} className="field" />
          <p className="hint">Vacío muestra “Consultar precio”.</p>
        </div>
      </div>
      <div>
        <label htmlFor="p-materiales" className="label">Materiales y terminación</label>
        <input id="p-materiales" value={form.materials} onChange={set('materials')} maxLength={300} placeholder="Algarrobo macizo, laca mate al agua" className="field" />
      </div>
      <label className="flex items-center gap-3 text-[15px]">
        <input
          type="checkbox"
          checked={form.featured}
          onChange={(event) => setFeatured(event.target.checked)}
          className="h-[18px] w-[18px] accent-acc"
        />
        Destacado: aparece en la portada del inicio
      </label>

      {message && <Notice kind={message.kind}>{message.text}</Notice>}
      <div>
        <button type="submit" disabled={saving} className="btn btn-primary">
          {saving ? 'Guardando…' : product ? 'Guardar datos' : 'Guardar y seguir con las fotos'}
        </button>
      </div>
    </form>
  );
}
