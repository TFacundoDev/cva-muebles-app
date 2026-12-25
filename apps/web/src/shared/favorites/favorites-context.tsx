'use client';

import type { ProductSummaryDto } from '@cva/shared';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useOptionalAuth } from '@/shared/auth/auth-context';
import { addFavorite, getFavorites, removeFavorite } from './favorites.client';

/** Session storage key used to retain a favorited product across an auth redirect. */
export const PENDING_FAVORITE_KEY = 'cva.pending.favorite';

/**
 * Persists a product ID in `sessionStorage` so it can be favorited once the user signs in.
 *
 * @param productId - Identifier of the product to favorite after authentication.
 */
export function savePendingFavorite(productId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(PENDING_FAVORITE_KEY, productId);
  } catch {
    // sessionStorage may not be available.
  }
}

function consumePendingFavorite(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.sessionStorage.getItem(PENDING_FAVORITE_KEY);
    if (value) window.sessionStorage.removeItem(PENDING_FAVORITE_KEY);
    return value;
  } catch {
    return null;
  }
}

interface FavoritesContextValue {
  ids: Set<string>;
  items: ProductSummaryDto[];
  count: number;
  loading: boolean;
  isFavorite(productId: string): boolean;
  toggle(productId: string): Promise<void>;
  reload(): Promise<void>;
}

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

/** Provides the authenticated user's favorites list and optimistic toggle actions. */
export function FavoritesProvider({ children }: { children: ReactNode }) {
  const auth = useOptionalAuth();
  const [ids, setIds] = useState<Set<string>>(() => new Set());
  const [items, setItems] = useState<ProductSummaryDto[]>([]);
  const [loading, setLoading] = useState(false);

  const idsRef = useRef(ids);
  const itemsRef = useRef(items);
  idsRef.current = ids;
  itemsRef.current = items;

  const isUser = auth?.status === 'user';
  const api = auth?.api;

  const reload = useCallback(async () => {
    if (!isUser || !api) return;
    setLoading(true);
    try {
      const data = await getFavorites(api);
      setIds(new Set(data.productIds));
      setItems(data.items);
    } finally {
      setLoading(false);
    }
  }, [isUser, api]);

  useEffect(() => {
    if (!isUser || !api) {
      setIds(new Set());
      setItems([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    void (async () => {
      try {
        const data = await getFavorites(api);
        if (cancelled) return;
        const nextIds = new Set(data.productIds);
        setIds(nextIds);
        setItems(data.items);

        const pendingId = consumePendingFavorite();
        if (pendingId && !nextIds.has(pendingId)) {
          try {
            await addFavorite(api, pendingId);
            if (cancelled) return;
            const refreshed = await getFavorites(api);
            if (cancelled) return;
            setIds(new Set(refreshed.productIds));
            setItems(refreshed.items);
          } catch {
            // Keep state consistent if the product no longer exists or adding the pending favorite fails.
          }
        }
      } catch {
        // Leave favorites empty if initial load fails; do not block the store.
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isUser, api]);

  const toggle = useCallback(
    async (productId: string) => {
      if (!isUser || !api) return;

      const prevIds = idsRef.current;
      const prevItems = itemsRef.current;
      const wasFavorite = prevIds.has(productId);

      const nextIds = new Set(prevIds);
      if (wasFavorite) {
        nextIds.delete(productId);
        setIds(nextIds);
        setItems(prevItems.filter((item) => item.id !== productId));
      } else {
        nextIds.add(productId);
        setIds(nextIds);
      }

      try {
        if (wasFavorite) {
          await removeFavorite(api, productId);
        } else {
          await addFavorite(api, productId);
          // Reload items in the background so /mi-cuenta has an up-to-date summary.
          void getFavorites(api)
            .then((refreshed) => {
              setIds(new Set(refreshed.productIds));
              setItems(refreshed.items);
            })
            .catch(() => undefined);
        }
      } catch {
        setIds(prevIds);
        setItems(prevItems);
      }
    },
    [isUser, api],
  );

  const value = useMemo<FavoritesContextValue>(
    () => ({
      ids,
      items,
      count: ids.size,
      loading,
      isFavorite: (productId: string) => ids.has(productId),
      toggle,
      reload,
    }),
    [ids, items, loading, toggle, reload],
  );

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

/**
 * Returns the favorites context, throwing if called outside `<FavoritesProvider>`.
 *
 * @returns Current favorites context value.
 */
export function useFavorites(): FavoritesContextValue {
  const value = useContext(FavoritesContext);
  if (!value) throw new Error('useFavorites se usa dentro de <FavoritesProvider>');
  return value;
}

/**
 * Returns the favorites context when inside `<FavoritesProvider>`, or `null` otherwise.
 *
 * @returns Current favorites context value or `null`.
 */
export function useOptionalFavorites(): FavoritesContextValue | null {
  return useContext(FavoritesContext);
}
