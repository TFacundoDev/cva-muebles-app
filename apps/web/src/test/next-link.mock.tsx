import type { ReactNode } from 'react';

/** `next/link` as a plain anchor: `vi.mock('next/link', () => import('@/test/next-link.mock'));` */
export default function Link({ href, children, ...props }: { href: string; children: ReactNode }) {
  return (
    <a href={href} {...props}>
      {children}
    </a>
  );
}
