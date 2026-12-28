import Link from 'next/link';
import { CvaLogo } from '@/shared/ui/cva-logo';

/**
 * Store mark and name, linking to the panel overview.
 *
 * @returns Brand link styled for the dark background.
 */
export function Brand() {
  return (
    <Link
      href="/admin"
      className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg font-serif text-[20px] font-bold text-white focus-visible:outline-tint"
    >
      <CvaLogo />
      <span className="truncate">CVA Muebles</span>
    </Link>
  );
}
