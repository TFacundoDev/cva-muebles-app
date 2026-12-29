'use client';

import Link from 'next/link';
import { type ComponentProps, createContext, type ReactNode, useContext } from 'react';

const Prefetch = createContext(true);

/**
 * Turns off background loading for the product links inside it.
 *
 * @remarks
 * The editor preview links to drafts, whose store page is still a 404. Loading it while the
 * owner publishes can leave that 404 cached after the publish signal, hiding the product for
 * up to five minutes.
 */
export function WithoutProductPrefetch({ children }: { children: ReactNode }) {
  return <Prefetch value={false}>{children}</Prefetch>;
}

/**
 * Link to a product page, loaded ahead of time unless it is inside {@link WithoutProductPrefetch}.
 *
 * @returns Next.js link element.
 */
export function ProductLink(props: Omit<ComponentProps<typeof Link>, 'prefetch'>) {
  return <Link {...props} prefetch={useContext(Prefetch) ? undefined : false} />;
}
