import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AccountPanel } from '../account-panel';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/shared/auth/auth-context', () => ({
  useAuth: () => ({ status: 'guest', mode: 'dev', error: null, signInDev: vi.fn(), signInWithGoogle: vi.fn() }),
}));

describe('AccountPanel', () => {
  it('antes de ingresar muestra el enlace a la política de privacidad', () => {
    render(<AccountPanel />);
    expect(screen.getByRole('link', { name: 'Política de privacidad' })).toHaveAttribute('href', '/privacidad');
  });
});
