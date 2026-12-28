import Image from 'next/image';

/**
 * Cover photos of a category. Decorative: the row names the category and counts its furniture.
 *
 * @returns Row of square photos, or nothing when the category has none.
 */
export function CategoryCovers({ covers, className = '' }: { covers: string[]; className?: string }) {
  if (covers.length === 0) return null;
  return (
    <span aria-hidden="true" className={`flex gap-1.5 ${className}`}>
      {covers.map((cover) => (
        <Image
          key={cover}
          src={cover}
          alt=""
          width={72}
          height={72}
          unoptimized
          className="h-14 w-14 flex-none rounded-lg bg-tint object-cover @min-[560px]:h-[72px] @min-[560px]:w-[72px]"
        />
      ))}
    </span>
  );
}
