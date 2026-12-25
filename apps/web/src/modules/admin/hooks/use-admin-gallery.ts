'use client';

import type { GalleryAdminDto, GalleryCountsDto, GalleryStatus, Paginated } from '@cva/shared';
import { useState } from 'react';
import { errorMessage } from '@/shared/api/browser-client';
import { useApiData, useAuth } from '@/shared/auth/auth-context';
import { GALLERY_CHANGED } from '../constants/events';
import { ADMIN_PATHS, deleteGalleryPost, moderateGalleryPost } from '../services/admin.client';

/**
 * Manages customer gallery moderation state and actions in the admin panel.
 *
 * @returns Active status filter, paginated posts, status counts, and moderation/deletion actions.
 */
export function useAdminGallery() {
  const { api } = useAuth();
  const [status, setStatus] = useState<GalleryStatus>('pending');
  const posts = useApiData<Paginated<GalleryAdminDto>>(ADMIN_PATHS.gallery(status));
  const counts = useApiData<GalleryCountsDto>(ADMIN_PATHS.galleryCounts);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<GalleryAdminDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
      await Promise.all([posts.reload(), counts.reload()]);
      window.dispatchEvent(new Event(GALLERY_CHANGED));
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  const moderate = (post: GalleryAdminDto, next: 'approved' | 'rejected' | 'hidden') =>
    run(() => moderateGalleryPost(api, post.id, next));

  const requestRemove = (post: GalleryAdminDto) => {
    setPendingDelete(post);
  };

  const cancelRemove = () => {
    if (!deleting) setPendingDelete(null);
  };

  const confirmRemove = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await run(() => deleteGalleryPost(api, pendingDelete.id));
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  };

  return {
    status,
    setStatus,
    posts,
    counts,
    error,
    moderate,
    pendingDelete,
    deleting,
    requestRemove,
    cancelRemove,
    confirmRemove,
  };
}
