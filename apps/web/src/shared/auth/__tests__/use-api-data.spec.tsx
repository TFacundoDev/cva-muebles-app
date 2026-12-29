import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useApiData } from '../auth-context';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/shared/api/browser-client', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  createApi: () => ({ get }),
}));

describe('useApiData', () => {
  const answers = new Map<string, (value: string) => void>();
  const setup = () =>
    renderHook(({ path }) => useApiData<string>(path), {
      wrapper: AuthProvider,
      initialProps: { path: '/pending' },
    });

  beforeEach(() => {
    answers.clear();
    get.mockReset();
    get.mockImplementation((path: string) => new Promise((resolve) => answers.set(path, resolve)));
  });

  it('ignores a slow response for a path that is no longer shown', async () => {
    const { result, rerender } = setup();
    rerender({ path: '/approved' });

    await act(async () => answers.get('/approved')?.('approved photos'));
    await act(async () => answers.get('/pending')?.('pending photos'));

    expect(result.current).toMatchObject({ data: 'approved photos', loading: false });
  });

  it('keeps the latest answer when two reloads of the same path finish out of order', async () => {
    const { result } = setup();
    const resolvers: ((value: string) => void)[] = [];
    get.mockImplementation(() => new Promise((resolve) => resolvers.push(resolve)));
    act(() => {
      void result.current.reload();
      void result.current.reload();
    });

    await act(async () => resolvers[1]('newer'));
    await act(async () => resolvers[0]('older'));

    expect(result.current.data).toBe('newer');
  });

  it('reloads the current path even from a callback kept from an earlier one', async () => {
    const { result, rerender } = setup();
    const { reload } = result.current;
    rerender({ path: '/approved' });
    await act(async () => answers.get('/approved')?.('approved photos'));

    act(() => void reload());
    await act(async () => answers.get('/approved')?.('approved photos, updated'));

    await waitFor(() => expect(result.current.data).toBe('approved photos, updated'));
  });
});
