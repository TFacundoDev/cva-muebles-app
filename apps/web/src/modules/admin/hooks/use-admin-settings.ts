'use client';

import { settingsSchema, type StoreSettings } from '@cva/shared';
import { type FormEvent, useEffect, useState } from 'react';
import { errorMessage } from '@/shared/api/browser-client';
import { useApiData, useAuth } from '@/shared/auth/auth-context';
import { ADMIN_PATHS, createAdminBackup, saveAdminSettings } from '../services/admin.client';

/**
 * Manages store settings form state, validation, saving, and manual backup execution.
 *
 * @returns Settings query state, form field bindings, feedback messages, and save/backup actions.
 */
export function useAdminSettings() {
  const { api } = useAuth();
  const settings = useApiData<StoreSettings>(ADMIN_PATHS.settings);
  const [form, setForm] = useState<StoreSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [backup, setBackup] = useState<string | null>(null);

  useEffect(() => {
    if (settings.data && !form) setForm(settings.data);
  }, [settings.data, form]);

  const set = (key: keyof StoreSettings) => (event: { target: { value: string } }) =>
    setForm((current) => (current ? { ...current, [key]: event.target.value } : current));

  async function save(event?: FormEvent) {
    event?.preventDefault();
    if (!form) return;
    // Same validation as the API so users get feedback before submitting.
    const parsed = settingsSchema.safeParse(form);
    if (!parsed.success) {
      setMessage({ kind: 'error', text: parsed.error.issues.map((issue) => issue.message).join('. ') });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      setForm(await saveAdminSettings(api, parsed.data));
      setMessage({ kind: 'ok', text: 'Cambios guardados. La tienda ya muestra los datos nuevos.' });
    } catch (cause) {
      setMessage({ kind: 'error', text: errorMessage(cause) });
    } finally {
      setSaving(false);
    }
  }

  async function runBackup() {
    setBackup('Haciendo la copia…');
    try {
      const result = await createAdminBackup(api);
      setBackup(
        result.file
          ? `Copia guardada: ${result.file}`
          : 'Las copias están apagadas: falta configurar el bucket privado (R2_BACKUP_BUCKET).',
      );
    } catch (cause) {
      setBackup(errorMessage(cause));
    }
  }

  return { settings, form, set, saving, message, backup, save, runBackup };
}
