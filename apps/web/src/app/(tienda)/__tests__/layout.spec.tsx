import { DEFAULT_SETTINGS } from '@cva/shared';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import StoreLayout from '../layout';

vi.mock('@/modules/store/services/store.server', () => ({ getSettings: async () => DEFAULT_SETTINGS }));
vi.mock('@/modules/catalog/services/catalog.server', () => ({ getCategories: async () => [] }));
vi.mock('@/shared/ui/site-header', () => ({ SiteHeader: () => null }));
vi.mock('@/shared/auth/auth-context', () => ({ AuthProvider: ({ children }: { children: ReactNode }) => children }));
vi.mock('@/shared/favorites/favorites-context', () => ({
  FavoritesProvider: ({ children }: { children: ReactNode }) => children,
}));

describe('StoreLayout', () => {
  it('el pie enlaza la política de privacidad', async () => {
    render(await StoreLayout({ children: null }));
    expect(screen.getByRole('link', { name: 'Privacidad' })).toHaveAttribute('href', '/privacidad');
  });
});
