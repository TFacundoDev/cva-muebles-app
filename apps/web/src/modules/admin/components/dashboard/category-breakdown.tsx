import Link from 'next/link';
import { Notice, Spinner } from '@/shared/ui/ui';
import type { CategoryCount } from '../../hooks/use-admin-dashboard';

/**
 * Product count per category as horizontal bars.
 *
 * @returns One row per category, or the loading and error states.
 */
export function CategoryBreakdown({
  categories,
  loading,
  error,
}: {
  categories: CategoryCount[] | null;
  loading: boolean;
  error: string | null;
}) {
  return (
    <section className="card flex min-w-0 flex-col gap-3 p-4 md:p-5">
      <h2 className="text-[22px]">Por categoría</h2>
      {error && <Notice kind="error">No se pudieron cargar las categorías. {error}</Notice>}
      {loading && <Spinner />}
      {categories?.length === 0 && (
        <Link href="/admin/categorias" className="self-start text-[15px] font-semibold text-acc underline">
          Crear una categoría
        </Link>
      )}
      {categories && categories.length > 0 && (
        <ul className="flex flex-col gap-3">
          {categories.map((category) => (
            <li key={category.id} className="flex items-center gap-3 text-[14px]">
              <span className="w-[38%] min-w-0 flex-none truncate">{category.name}</span>
              <span aria-hidden="true" className="h-2 min-w-0 flex-1 rounded-full bg-tint">
                <span className="block h-full rounded-full bg-oak" style={{ width: `${category.percent}%` }} />
              </span>
              <span className="w-7 flex-none text-right font-semibold tabular-nums">{category.count}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
