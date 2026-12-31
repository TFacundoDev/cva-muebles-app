'use client';

import type { GalleryAdminDto, GalleryCountsDto, GalleryStatus, Paginated } from '@cva/shared';
import { useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/browser-client';
import { useApiData, useAuth } from '@/shared/auth/auth-context';
import { GALLERY_CHANGED } from '../constants/events';
import { ADMIN_PATHS, deleteGalleryPost, moderateGalleryPost } from '../services/admin.client';

/**
 * Manages customer gallery moderation state and actions in the admin panel.
 *
 * @returns Active status filter, paginated posts, status counts, ids being moderated,
 * and moderation/deletion actions.
 */
export function useAdminGallery() {
  const { api } = useAuth();
  const [status, setStatus] = useState<GalleryStatus>('pending');
  const posts = useApiData<Paginated<GalleryAdminDto>>(ADMIN_PATHS.gallery(status));
  const counts = useApiData<GalleryCountsDto>(ADMIN_PATHS.galleryCounts);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<GalleryAdminDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());
  // State updates too late to stop a second click in the same frame.
  const busyRef = useRef(new Set<string>());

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

  /** Changes the status of a photo. Ignored while that photo is already being moderated. */
  const moderate = async (post: GalleryAdminDto, next: 'approved' | 'rejected' | 'hidden') => {
    if (busyRef.current.has(post.id)) return;
    busyRef.current.add(post.id);
    setBusyIds(new Set(busyRef.current));
    await run(() => moderateGalleryPost(api, post.id, next));
    busyRef.current.delete(post.id);
    setBusyIds(new Set(busyRef.current));
  };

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
    busyIds,
    moderate,
    pendingDelete,
    deleting,
    requestRemove,
    cancelRemove,
    confirmRemove,
  };
}
