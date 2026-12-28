'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';

const GAP = 24;

/**
 * Column that sticks below the site header on desktop, only while it fits the
 * viewport height; a taller one scrolls with the page so nothing gets cut off.
 *
 * @returns Wrapper around the column content.
 */
export function StickyColumn({ className = '', children }: { className?: string; children: ReactNode }) {
  const column = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState<number | null>(null);

  useEffect(() => {
    const element = column.current;
    if (!element) return;
    const measure = () => {
      const header = document.querySelector('header');
      const offset = (header?.offsetHeight ?? 0) + GAP;
      setTop(element.offsetHeight + offset <= window.innerHeight ? offset : null);
    };
    measure();
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, []);

  return (
    <div
      ref={column}
      className={`${top === null ? '' : 'lg:sticky'} ${className}`}
      style={top === null ? undefined : { top }}
    >
      {children}
    </div>
  );
}
