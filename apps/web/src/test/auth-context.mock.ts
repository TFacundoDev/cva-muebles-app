import { vi } from 'vitest';

/**
 * Shared mock of `@/shared/auth/auth-context`. In a spec:
 *
 *   vi.mock('@/shared/auth/auth-context', async () => (await import('@/test/auth-context.mock')).authContextMock);
 *   import { useAuth as mockUseAuth } from '@/test/auth-context.mock';
 *
 * Then set return values on the imported `vi.fn()`s. Each spec file gets its own instances; reset them in
 * `beforeEach` when call state must not leak between tests.
 */
export const useAuth = vi.fn();
export const useOptionalAuth = vi.fn();
export const useApiData = vi.fn();

/** What the mocked module exposes. `useApiData` records only the path, not the loader. */
export const authContextMock = {
  useAuth: () => useAuth(),
  useOptionalAuth: () => useOptionalAuth(),
  useApiData: (path: string | null) => useApiData(path),
};
