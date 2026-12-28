import Image from 'next/image';

/**
 * Store logo: the uploaded one, or the default furniture mark. Decorative, so the store name
 * has to be written beside it.
 *
 * @returns Uploaded logo on a light plate, readable over dark headers, or the default mark.
 */
export function CvaLogo({ size = 'md', logoUrl }: { size?: 'sm' | 'md'; logoUrl?: string | null }) {
  if (logoUrl) {
    return (
      // Unoptimized: the API already stores it small.
      <Image
        src={logoUrl}
        alt=""
        width={96}
        height={40}
        unoptimized
        className={`w-auto max-w-24 shrink-0 rounded-lg bg-[#faf8f5] object-contain p-0.5 ${size === 'sm' ? 'h-8' : 'h-10'}`}
      />
    );
  }

  const boxClass = size === 'sm' ? 'h-7 w-7 rounded-lg' : 'h-8 w-8 rounded-lg';
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center border border-white/15 bg-gradient-to-br from-[#9e4a28] to-[#6f321a] text-[#faf8f5] shadow-sm ${boxClass}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]'}
        aria-hidden="true"
      >
        <path d="M5 10.5h14" />
        <path d="M6.5 10.5v7.5" />
        <path d="M17.5 10.5v7.5" />
        <path d="M8.5 6.5h7l1.5 4h-10l1.5-4Z" />
      </svg>
    </span>
  );
}
