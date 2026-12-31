'use client';

import type { FormEvent } from 'react';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { Notice } from '@/shared/ui/ui';
import { AboutSection } from '../components/settings/about-section';
import { BackupCard } from '../components/settings/backup-card';
import { BusinessSection } from '../components/settings/business-section';
import { LocationSection } from '../components/settings/location-section';
import { SaveBar } from '../components/settings/save-bar';
import { SettingsSkeleton } from '../components/settings/settings-skeleton';
import { WhatsappSection } from '../components/settings/whatsapp-section';
import { useAdminSettings } from '../hooks/use-admin-settings';
import { useStoreLogo } from '../hooks/use-store-logo';
import { useUnsavedWarning } from '../hooks/use-unsaved-warning';

const FORM_ID = 'store-settings';

/**
 * Store details shown on the storefront: logo, contact info, address, map, and copy, each
 * beside a sample of how customers see it.
 *
 * @returns Store settings form, manual backup, and save bar.
 */
export function AdminSettingsView() {
  const { settings, form, update, errors, dirty, saving, saveError, saved, save, backup, backingUp, runBackup } =
    useAdminSettings();
  const logo = useStoreLogo(settings.data?.logoUrl ?? null);
  const leave = useUnsavedWarning(dirty);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const invalid = await save();
    if (invalid) document.getElementById(`s-${invalid}`)?.focus();
  }

  const title = <h1 className="text-[34px] md:text-[40px]">Ajustes del local</h1>;

  if (!form) {
    return (
      <>
        {title}
        {settings.error ? <Notice kind="error">{settings.error}</Notice> : <SettingsSkeleton />}
      </>
    );
  }

  const section = { form, errors, update };

  return (
    <>
      {title}
      <form
        id={FORM_ID}
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex w-full flex-col gap-5 [&_.field]:scroll-mb-40"
      >
        <BusinessSection {...section} logo={logo} />
        <WhatsappSection {...section} logoUrl={logo.url} />
        <LocationSection {...section} />
        <AboutSection {...section} />
      </form>

      <BackupCard message={backup} busy={backingUp} onRun={() => void runBackup()} />

      <SaveBar formId={FORM_ID} dirty={dirty} saving={saving} saved={saved} error={saveError} />

      <ConfirmDialog
        open={leave.open}
        title="Tenés cambios sin guardar"
        message="Si salís ahora, se pierden."
        confirmLabel="Salir sin guardar"
        cancelLabel="Seguir editando"
        onConfirm={leave.confirm}
        onCancel={leave.cancel}
      />
    </>
  );
}
