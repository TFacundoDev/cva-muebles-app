import { vi } from 'vitest';
import type { Api } from '@/shared/api/browser-client';
import type { useAuth } from '@/shared/auth/auth-context';

type AuthValue = ReturnType<typeof useAuth>;

/** API client whose methods are all `vi.fn()`. Pass overrides to answer specific calls. */
export function createMockApi(overrides: Partial<Api> = {}): Api {
  return {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    del: vi.fn(),
    upload: vi.fn(),
    ...overrides,
  };
}

/** Value returned by `useAuth()`. A guest in dev mode unless overridden. */
export function makeAuth(overrides: Partial<AuthValue> = {}): AuthValue {
  return {
    status: 'guest',
    me: null,
    error: null,
    mode: 'dev',
    api: createMockApi(),
    refreshMe: vi.fn().mockResolvedValue(undefined),
    signInWithGoogle: vi.fn().mockResolvedValue(undefined),
    signInDev: vi.fn().mockResolvedValue(undefined),
    signOut: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}
