'use client';

import {
  type GalleryMineDto,
  IMAGE_CONTENT_TYPES,
  MAX_IMAGE_BYTES,
  type Paginated,
  type ProductSummaryDto,
} from '@cva/shared';
import { type FormEvent, useEffect, useState } from 'react';
import { errorMessage } from '@/shared/api/browser-client';
import { useApiData, useAuth } from '@/shared/auth/auth-context';
import {
  createGalleryPost,
  GALLERY_CLIENT_PATHS,
  uploadGalleryPhoto,
} from '../services/gallery.client';

/**
 * Manages state, client-side file validation, preview URL lifecycle, and submission
 * for the customer gallery photo upload form.
 *
 * @returns Auth state, catalog/submission queries, form fields, upload progress, and handlers.
 */
export function useUploadPhoto() {
  const { status, me, api, signOut } = useAuth();
  const products = useApiData<Paginated<ProductSummaryDto>>(
    status === 'user' ? GALLERY_CLIENT_PATHS.products : null,
  );
  const mine = useApiData<GalleryMineDto[]>(status === 'user' ? GALLERY_CLIENT_PATHS.mine : null);

  const [productId, setProductId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [consent, setConsent] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  // Preview of the selected photo.
  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function choose(candidate: File | undefined) {
    setError(null);
    if (!candidate) return;
    if (!(IMAGE_CONTENT_TYPES as readonly string[]).includes(candidate.type)) {
      return setError('Elegí una foto en formato JPG, PNG o WebP.');
    }
    if (candidate.size > MAX_IMAGE_BYTES) {
      return setError('La foto pesa más de 10 MB. Elegí una más liviana.');
    }
    setFile(candidate);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!file || !productId || !consent) return;
    setError(null);
    setProgress(0);
    try {
      const key = await uploadGalleryPhoto(api, file, setProgress);
      await createGalleryPost(api, { key, productId, caption, consent: true });
      setSent(true);
      setFile(null);
      setCaption('');
      setConsent(false);
      void mine.reload();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setProgress(null);
    }
  }

  return {
    status,
    me,
    signOut,
    products,
    mine,
    productId,
    setProductId,
    file,
    preview,
    caption,
    setCaption,
    consent,
    setConsent,
    dragging,
    setDragging,
    progress,
    error,
    sent,
    setSent,
    choose,
    submit,
  };
}
