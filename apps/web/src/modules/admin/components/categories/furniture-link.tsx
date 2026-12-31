import Link from 'next/link';
import { productsHref } from '../../utils/product-filters';

/**
 * Furniture count of a category, linking to those products.
 *
 * @returns Link, or a warning when customers would find the category empty.
 */
export function FurnitureLink({ slug, count }: { slug: string; count: number }) {
  if (count === 0) {
    return (
      <span className="w-fit rounded-full bg-honey-soft px-2.5 py-1 text-[13px] font-semibold text-honey-ink">
        Sin muebles
      </span>
    );
  }
  return (
    <Link href={productsHref({ categoria: slug })} className="w-fit py-1 text-[14px] font-semibold text-acc underline">
      {count === 1 ? '1 mueble' : `${count} muebles`}
    </Link>
  );
}
