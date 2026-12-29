import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ProductLink, WithoutProductPrefetch } from '../product-link';

vi.mock('next/link', () => ({
  default: ({ href, prefetch, children }: { href: string; prefetch?: boolean; children: ReactNode }) => (
    <a href={href} data-prefetch={String(prefetch)}>
      {children}
    </a>
  ),
}));

describe('ProductLink', () => {
  it('keeps the default loading in the store', () => {
    render(<ProductLink href="/muebles/mesas/mesa">Mesa</ProductLink>);
    expect(screen.getByRole('link', { name: 'Mesa' })).toHaveAttribute('data-prefetch', 'undefined');
  });

  it('does not load the page ahead of time inside the editor preview', () => {
    render(
      <WithoutProductPrefetch>
        <ProductLink href="/muebles/mesas/mesa">Mesa</ProductLink>
      </WithoutProductPrefetch>,
    );
    expect(screen.getByRole('link', { name: 'Mesa' })).toHaveAttribute('data-prefetch', 'false');
  });
});
