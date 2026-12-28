function Tools() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 300 92"
      fill="none"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="mt-auto w-full max-w-[300px] self-end stroke-honey-soft opacity-35"
    >
      {/* Handsaw */}
      <path d="M8 40 118 26l4 34-8 2-5-5-6 6-5-5-6 6-5-5-6 6-5-5-6 6-5-5-6 6-5-5-6 6-5-5-6 6-5-5-6 5z" />
      <path d="M118 26c14-8 30-4 34 8l4 24c1 9-8 14-15 9l-19-7z" />
      <path d="M130 36c5-3 12-2 14 3l2 11c0 4-4 5-7 3l-8-4z" />
      {/* Hand plane */}
      <path d="M182 82h110V68c0-6-4-10-10-10h-90c-6 0-10 4-10 10z" />
      <path d="M200 58c-4-10 2-20 11-20 6 0 9 5 7 10l-4 10M236 58l12-30h10l-9 30M270 58c-3-5-1-12 5-12s8 7 5 12" />
      <path d="M8 88h146" strokeDasharray="2 7" />
    </svg>
  );
}

/**
 * Workshop story as in the home page section.
 *
 * @returns Non-interactive sample.
 */
export function WorkshopPreview({ title, text }: { title: string; text: string }) {
  const paragraphs = text.trim().split(/\n{2,}/);
  return (
    <figure aria-label="Así se ve en el inicio" className="flex flex-1 flex-col gap-6 p-5 md:p-6">
      {text.trim() ? (
        <div className="flex flex-col gap-2.5 break-words text-[#faf8f5]">
          <p className="font-serif text-[24px] leading-tight font-semibold">{title || 'El taller'}</p>
          {paragraphs.map((paragraph, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: paragraphs are plain text without identity.
            <p key={index} className="text-[14px] leading-relaxed text-[#d8cfc5]">
              {paragraph}
            </p>
          ))}
        </div>
      ) : (
        <p className="text-[14px] text-[#d8cfc5]">La sección no se muestra.</p>
      )}
      <Tools />
    </figure>
  );
}
