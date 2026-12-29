import Image from 'next/image';

/**
 * Photo of the whole piece, never cropped. The space left by its proportions is filled
 * with a blurred copy of the same photo. Needs a positioned parent with a fixed size.
 *
 * @returns Backdrop and photo.
 */
export function ProductPhoto({
  src,
  alt,
  sizes,
  priority,
  className = '',
}: {
  src: string;
  alt: string;
  /** Shared by both images, so the browser downloads the file only once. */
  sizes: string;
  priority?: boolean;
  /** Extra classes for the photo, not for its backdrop. */
  className?: string;
}) {
  return (
    <>
      <Image
        src={src}
        alt=""
        aria-hidden="true"
        fill
        sizes={sizes}
        className="scale-125 object-cover opacity-60 blur-xl"
      />
      <Image src={src} alt={alt} fill priority={priority} sizes={sizes} className={`object-contain ${className}`} />
    </>
  );
}
