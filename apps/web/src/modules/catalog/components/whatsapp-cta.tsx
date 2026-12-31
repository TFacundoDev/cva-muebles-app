'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/shared/ui/ui';

/**
 * Main WhatsApp button plus, below the `lg` breakpoint, a bottom bar with the
 * price that shows only while that button is out of view.
 *
 * @remarks
 * The `data-contact-bar` attribute lets the page reserve room for the bar after its
 * last content (see `globals.css`).
 *
 * @returns Button and fixed bar.
 */
export function WhatsAppCta({ href, price }: { href: string; price: string }) {
  const button = useRef<HTMLAnchorElement>(null);
  const [outOfView, setOutOfView] = useState(false);

  useEffect(() => {
    const element = button.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      const latest = entries.at(-1);
      if (latest) setOutOfView(!latest.isIntersecting);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <a ref={button} href={href} target="_blank" rel="noopener noreferrer" className="btn btn-wa min-h-12">
        <Icon name="phone" size={18} /> Consultar por WhatsApp
      </a>
      <div
        data-contact-bar
        hidden={!outOfView}
        className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 border-t border-line bg-bg px-5 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 lg:hidden"
      >
        <span className="min-w-0 truncate text-[18px] font-semibold text-walnut">{price}</span>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Consultar por WhatsApp"
          className="btn btn-wa min-h-11 flex-none"
        >
          <Icon name="phone" size={18} /> WhatsApp
        </a>
      </div>
    </>
  );
}
