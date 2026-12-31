import Image from 'next/image';

/**
 * Cover photos of a category. Decorative: the row names the category and counts its furniture.
 *
 * @returns Row of square photos, only the first one on narrow lists, or nothing without photos.
 */
export function CategoryCovers({ covers }: { covers: string[] }) {
  if (covers.length === 0) return null;
  return (
    <span aria-hidden="true" className="flex flex-none gap-1.5">
      {covers.map((cover, index) => (
        <Image
          key={cover}
          src={cover}
          alt=""
          width={64}
          height={64}
          unoptimized
          className={`h-14 w-14 flex-none rounded-lg bg-tint object-cover ${index > 0 ? 'hidden @min-[620px]:block' : ''}`}
        />
      ))}
    </span>
  );
}
