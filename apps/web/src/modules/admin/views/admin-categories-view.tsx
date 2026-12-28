'use client';

import { useRouter } from 'next/navigation';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { Notice } from '@/shared/ui/ui';
import { AddCategoryForm } from '../components/categories/add-category-form';
import { CategoryList } from '../components/categories/category-list';
import { CategorySkeleton } from '../components/categories/category-skeleton';
import { useAdminCategories } from '../hooks/use-admin-categories';
import { productsHref } from '../utils/product-filters';

/**
 * Admin categories management view for creating, renaming, reordering, and deleting categories.
 *
 * @returns Creation form, ordered category list, and delete dialog.
 */
export function AdminCategoriesView() {
  const router = useRouter();
  const { categories, name, setName, error, create, pendingDelete, deleting, cancelRemove, confirmRemove, ...list } =
    useAdminCategories();
  const items = categories.data ?? [];
  // The API refuses to delete a category with furniture, so offer to see it instead.
  const blocking = pendingDelete ? (list.furniture?.get(pendingDelete.id)?.count ?? 0) : 0;

  return (
    <>
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <h1 className="text-[34px] md:text-[40px]">Categorías</h1>
        <AddCategoryForm
          name={name}
          onNameChange={setName}
          onSubmit={(event) => void create(event)}
          className="md:w-[380px]"
        />
      </div>

      {(error ?? categories.error) && <Notice kind="error">{error ?? categories.error}</Notice>}

      {categories.loading ? <CategorySkeleton /> : <CategoryList categories={items} {...list} />}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Borrar categoría"
        message={
          blocking > 0
            ? blocking === 1
              ? 'Tiene 1 mueble. Pasalo a otra categoría antes de borrarla.'
              : `Tiene ${blocking} muebles. Pasalos a otra categoría antes de borrarla.`
            : pendingDelete
              ? `¿Borrar la categoría "${pendingDelete.name}"?`
              : ''
        }
        confirmLabel={blocking > 0 ? 'Ver muebles' : 'Borrar'}
        destructive={blocking === 0}
        busy={deleting}
        onConfirm={
          blocking > 0 && pendingDelete
            ? () => router.push(productsHref({ categoria: pendingDelete.slug }))
            : confirmRemove
        }
        onCancel={cancelRemove}
      />
    </>
  );
}
