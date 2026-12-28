'use client';

import type { ImageDto } from '@cva/shared';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/shared/auth/auth-context';
import { addProductImage, uploadProductImage } from '../services/admin.client';

/** Photo picked for a product that does not exist yet. Its URL only works in this tab. */
interface NewPhoto extends ImageDto {
  file: File;
}

/**
 * Keeps the photos picked while creating a product, and uploads them once it exists.
 *
 * @returns Picked photos, upload progress, and handlers to add, sort, remove, and upload them.
 */
export function useNewProductPhotos() {
  const { api } = useAuth();
  const [photos, setPhotos] = useState<NewPhoto[]>([]);
  const [progress, setProgress] = useState<string | null>(null);
  const urls = useRef<string[]>([]);

  useEffect(() => {
    const created = urls.current;
    return () => {
      for (const url of created) URL.revokeObjectURL(url);
    };
  }, []);

  const add = (files: File[]) => {
    const added = files.map((file) => {
      const url = URL.createObjectURL(file);
      urls.current.push(url);
      return { id: url, url, sortOrder: 0, file };
    });
    setPhotos((current) => [...current, ...added]);
  };

  const place = (index: number, target: number) =>
    setPhotos((current) => {
      const next = [...current];
      next.splice(target, 0, ...next.splice(index, 1));
      return next;
    });

  const remove = (id: string) => setPhotos((current) => current.filter((photo) => photo.id !== id));

  /**
   * Uploads the photos in order. One that fails does not stop the others.
   *
   * @param productId - Product that was just created.
   * @returns How many photos could not be uploaded.
   */
  async function uploadTo(productId: string): Promise<number> {
    let failed = 0;
    for (const [index, { file }] of photos.entries()) {
      setProgress(`Subiendo foto ${index + 1} de ${photos.length}…`);
      try {
        await addProductImage(api, productId, await uploadProductImage(api, productId, file));
      } catch {
        failed++;
      }
    }
    setProgress(null);
    return failed;
  }

  return { photos, progress, add, place, remove, uploadTo };
}
