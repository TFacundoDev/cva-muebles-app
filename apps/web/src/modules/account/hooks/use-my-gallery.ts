'use client';

import type { GalleryMineDto } from '@cva/shared';
import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from '@/shared/api/browser-client';
import { useAuth } from '@/shared/auth/auth-context';
import { deleteMyPhoto, listMyGallery } from '../services/account.client';

/**
 * Loads and manages the authenticated user's own gallery submissions.
 *
 * @returns Gallery posts, loading/error state, and reload/remove actions.
 */
export function useMyGallery() {
  const { status, api } = useAuth();
  const [posts, setPosts] = useState<GalleryMineDto[]>([]);
  const [loading, setLoading] = useState(status === 'user');
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (status !== 'user') {
      setPosts([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    try {
      const data = await listMyGallery(api);
      setPosts(data);
      setError(null);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setLoading(false);
    }
  }, [status, api]);

  const remove = useCallback(
    async (id: string) => {
      await deleteMyPhoto(api, id);
      setPosts((current) => current.filter((post) => post.id !== id));
    },
    [api],
  );

  useEffect(() => {
    if (status !== 'user') {
      setPosts([]);
      setLoading(false);
      setError(null);
      return;
    }
    void reload();
  }, [status, reload]);

  return { posts, loading, error, reload, remove };
}
