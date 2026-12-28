import Link from 'next/link';
import { CvaLogo } from '@/shared/ui/cva-logo';

/**
 * Store mark and name, linking to the panel overview.
 *
 * @returns Brand link styled for the dark background.
 */
export function Brand({ logoUrl }: { logoUrl?: string | null }) {
  return (
    <Link
      href="/admin"
      className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg font-serif text-[20px] font-bold text-white focus-visible:outline-tint"
    >
      <CvaLogo logoUrl={logoUrl} />
      <span className="line-clamp-2 min-w-0 leading-tight">CVA Muebles</span>
    </Link>
  );
}
