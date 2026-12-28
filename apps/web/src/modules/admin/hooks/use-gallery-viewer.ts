'use client';

import type { GalleryAdminDto } from '@cva/shared';
import { useEffect, useState } from 'react';

/**
 * Tracks the photo shown large. When that photo leaves the list (moderated or
 * deleted), the one that took its place is shown; an emptied list closes the view.
 *
 * @param items - Photos of the active tab, in display order.
 * @returns Shown photo or `null`, and open, close and browse actions.
 */
export function useGalleryViewer(items: GalleryAdminDto[]) {
  const [shown, setShown] = useState<{ id: string; index: number } | null>(null);
  const found = items.findIndex((post) => post.id === shown?.id);
  const index = found >= 0 ? found : Math.min(shown?.index ?? 0, items.length - 1);
  const current = shown ? (items[index] ?? null) : null;

  useEffect(() => {
    if (shown && items.length === 0) setShown(null);
  }, [shown, items.length]);

  const show = (position: number) => {
    const post = items[position];
    if (post) setShown({ id: post.id, index: position });
  };

  // Remembers the replacement so that later list changes follow it.
  useEffect(() => {
    if (current && current.id !== shown?.id) setShown({ id: current.id, index });
  }, [current, shown?.id, index]);

  return {
    current,
    open: (post: GalleryAdminDto) => show(items.indexOf(post)),
    close: () => setShown(null),
    previous: current && index > 0 ? () => show(index - 1) : null,
    next: current && index < items.length - 1 ? () => show(index + 1) : null,
  };
}
