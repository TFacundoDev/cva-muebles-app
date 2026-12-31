'use client';

import type { StoreSettings, StoreSettingsDto } from '@cva/shared';
import { useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/browser-client';
import { useApiData, useAuth } from '@/shared/auth/auth-context';
import { ADMIN_PATHS, createAdminBackup, saveAdminSettings } from '../services/admin.client';
import {
  hasSettingsChanges,
  mergeSaved,
  SETTINGS_FIELDS,
  type SettingsErrors,
  type SettingsField,
  validateSettings,
} from '../utils/settings-form';

/**
 * Manages store settings form state, validation, saving, and manual backup execution.
 *
 * @returns Settings query state, form values, field errors, and save/backup actions.
 */
export function useAdminSettings() {
  const { api } = useAuth();
  const settings = useApiData<StoreSettingsDto>(ADMIN_PATHS.settings);
  const [form, setForm] = useState<StoreSettings | null>(null);
  const [savedSettings, setSavedSettings] = useState<StoreSettings | null>(null);
  const [errors, setErrors] = useState<SettingsErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [backup, setBackup] = useState<string | null>(null);
  const [backingUp, setBackingUp] = useState(false);
  // Refs rather than state: a second click can arrive before the next render.
  const savingRef = useRef(false);
  const backingUpRef = useRef(false);

  useEffect(() => {
    if (settings.data && !form) {
      setForm(settings.data);
      setSavedSettings(settings.data);
    }
  }, [settings.data, form]);

  const dirty = Boolean(form && savedSettings && hasSettingsChanges(form, savedSettings));

  function update(field: SettingsField, value: string) {
    setForm((current) => (current ? { ...current, [field]: value } : current));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setJustSaved(false);
    setSaveError(null);
  }

  /** Saves the form. Returns the first invalid field, if any, so the view can focus it. */
  async function save(): Promise<SettingsField | null> {
    if (!form || savingRef.current) return null;
    // Same validation as the API so users get feedback before submitting.
    const result = validateSettings(form);
    if (result.errors) {
      setErrors(result.errors);
      return SETTINGS_FIELDS.find((field) => result.errors[field]) ?? null;
    }
    const sent = form;
    savingRef.current = true;
    setSaving(true);
    setSaveError(null);
    setJustSaved(false);
    try {
      const saved = await saveAdminSettings(api, result.data);
      setForm((current) => (current ? mergeSaved(current, sent, saved) : saved));
      setSavedSettings(saved);
      setJustSaved(true);
    } catch (cause) {
      setSaveError(errorMessage(cause));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
    return null;
  }

  async function runBackup() {
    if (backingUpRef.current) return;
    backingUpRef.current = true;
    setBackingUp(true);
    setBackup(null);
    try {
      const result = await createAdminBackup(api);
      setBackup(result.file ? 'Copia guardada.' : 'Las copias todavía no están activadas.');
    } catch (cause) {
      setBackup(errorMessage(cause));
    } finally {
      backingUpRef.current = false;
      setBackingUp(false);
    }
  }

  return {
    settings,
    form,
    update,
    errors,
    dirty,
    saving,
    saveError,
    saved: justSaved && !dirty,
    save,
    backup,
    backingUp,
    runBackup,
  };
}
