'use client';

import { IMAGE_CONTENT_TYPES, MAX_IMAGE_BYTES } from '@cva/shared';
import { useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/browser-client';
import { useAuth } from '@/shared/auth/auth-context';
import { LOGO_CHANGED } from '../constants/events';
import { deleteStoreLogo, uploadStoreLogo } from '../services/admin.client';

/**
 * Changes the store logo. Unlike the rest of the settings, it is saved right away.
 *
 * @param saved - Logo URL that came with the settings.
 * @returns Current logo, busy flag, error, and actions.
 */
export function useStoreLogo(saved: string | null) {
  const { api } = useAuth();
  // `undefined` until it changes here.
  const [changed, setChanged] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);

  async function run(action: () => Promise<{ logoUrl?: string | null }>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      setChanged((await action()).logoUrl ?? null);
      window.dispatchEvent(new Event(LOGO_CHANGED));
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  async function upload(file: File) {
    if (!(IMAGE_CONTENT_TYPES as readonly string[]).includes(file.type)) {
      setError('Usá una imagen JPG, PNG o WebP.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('La imagen pesa demasiado. El máximo es 10 MB.');
      return;
    }
    await run(() => uploadStoreLogo(api, file));
  }

  return {
    url: changed === undefined ? saved : changed,
    busy,
    error,
    upload,
    remove: () => run(() => deleteStoreLogo(api)),
  };
}
