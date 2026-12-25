'use client';

import { IMAGE_CONTENT_TYPES, MAX_IMAGE_BYTES, profileUpdateSchema } from '@cva/shared';
import { useCallback, useState } from 'react';
import { errorMessage } from '@/shared/api/browser-client';
import { useAuth } from '@/shared/auth/auth-context';
import { deleteAvatar, updateProfile, uploadAvatar } from '../services/account.client';

const ALLOWED_IMAGE_TYPES = new Set<string>(IMAGE_CONTENT_TYPES);

/**
 * Manages state and mutations for updating the authenticated user's display name and avatar.
 *
 * @returns Loading flags, feedback messages, and profile update actions.
 */
export function useAccountProfile() {
  const { api, refreshMe } = useAuth();
  const [savingName, setSavingName] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [deletingAvatar, setDeletingAvatar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const clearMessages = useCallback(() => {
    setError(null);
    setSuccess(null);
  }, []);

  const saveDisplayName = useCallback(
    async (rawName: string): Promise<boolean> => {
      clearMessages();
      const parsed = profileUpdateSchema.safeParse({ displayName: rawName });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? 'Revisá el nombre ingresado.');
        return false;
      }

      setSavingName(true);
      try {
        await updateProfile(api, parsed.data);
        await refreshMe();
        setSuccess('Nombre actualizado correctamente.');
        return true;
      } catch (cause) {
        setError(errorMessage(cause));
        return false;
      } finally {
        setSavingName(false);
      }
    },
    [api, refreshMe, clearMessages],
  );

  const changeAvatar = useCallback(
    async (file: File): Promise<boolean> => {
      clearMessages();
      if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
        setError('Formato no soportado. Usá una imagen JPG, PNG o WebP.');
        return false;
      }
      if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
        setError('La imagen es muy pesada. Máximo 10 MB.');
        return false;
      }

      setUploadingAvatar(true);
      try {
        await uploadAvatar(api, file);
        await refreshMe();
        setSuccess('Foto de perfil actualizada.');
        return true;
      } catch (cause) {
        setError(errorMessage(cause));
        return false;
      } finally {
        setUploadingAvatar(false);
      }
    },
    [api, refreshMe, clearMessages],
  );

  const removeAvatar = useCallback(async (): Promise<boolean> => {
    clearMessages();
    setDeletingAvatar(true);
    try {
      await deleteAvatar(api);
      await refreshMe();
      setSuccess('Foto de perfil eliminada.');
      return true;
    } catch (cause) {
      setError(errorMessage(cause));
      return false;
    } finally {
      setDeletingAvatar(false);
    }
  }, [api, refreshMe, clearMessages]);

  return {
    savingName,
    uploadingAvatar,
    deletingAvatar,
    error,
    success,
    clearMessages,
    saveDisplayName,
    changeAvatar,
    removeAvatar,
  };
}
