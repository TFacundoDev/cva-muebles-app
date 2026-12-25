'use client';

import { type MeDto, profileUpdateSchema } from '@cva/shared';
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from 'react';
import { Icon, Notice } from '@/shared/ui/ui';
import { UserAvatar } from '@/shared/ui/user-avatar';
import { useAccountProfile } from '../hooks/use-account-profile';

/**
 * Account profile tab for updating the user's avatar image and visible display name.
 *
 * @param props - Component properties.
 * @returns Profile photo uploader and personal details form.
 */
export function ProfileTab({
  me,
}: {
  /** Current authenticated user profile DTO. */
  me: MeDto;
}) {
  const {
    savingName,
    uploadingAvatar,
    deletingAvatar,
    error,
    success,
    clearMessages,
    saveDisplayName,
    changeAvatar,
    removeAvatar,
  } = useAccountProfile();

  const [displayName, setDisplayName] = useState(me.displayName);
  const [nameError, setNameError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDisplayName(me.displayName);
  }, [me.displayName]);

  const busyAvatar = uploadingAvatar || deletingAvatar;

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    void changeAvatar(file);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = profileUpdateSchema.safeParse({ displayName });
    if (!parsed.success) {
      setNameError(parsed.error.issues[0]?.message ?? 'Revisá el nombre ingresado.');
      return;
    }
    setNameError(null);
    await saveDisplayName(parsed.data.displayName);
  }

  return (
    <div className="flex flex-col gap-6">
      {error && <Notice kind="error">{error}</Notice>}
      {success && <Notice kind="ok">{success}</Notice>}

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="card flex flex-col gap-5 p-6 lg:col-span-5">
          <div className="flex flex-col gap-1">
            <h2 className="font-serif text-[22px] text-ink">Foto de perfil</h2>
            <p className="text-[14px] text-muted">Se muestra en tu cuenta y en las fotos que compartas en la galería.</p>
          </div>

          <div className="flex items-center gap-4">
            <UserAvatar size="lg" name={me.displayName} avatarUrl={me.avatarUrl} />
            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="sr-only"
                  aria-label="Seleccionar foto de perfil"
                />
                <button
                  type="button"
                  disabled={busyAvatar}
                  onClick={() => {
                    clearMessages();
                    fileInputRef.current?.click();
                  }}
                  className="btn btn-outline !px-4 !py-2 !text-[14px] disabled:opacity-60"
                >
                  <Icon name="camera" size={16} />
                  {uploadingAvatar ? 'Subiendo…' : 'Cambiar foto'}
                </button>
                {me.avatarUrl && (
                  <button
                    type="button"
                    disabled={busyAvatar}
                    onClick={() => void removeAvatar()}
                    className="btn btn-outline !border-[#e5b3ab] !px-4 !py-2 !text-[14px] !text-[#7a1f14] hover:!bg-[#f8dad5]/40 disabled:opacity-60"
                  >
                    <Icon name="trash" size={16} />
                    {deletingAvatar ? 'Quitando…' : 'Quitar foto'}
                  </button>
                )}
              </div>
              <p className="text-[12.5px] text-muted">JPG, PNG o WebP, hasta 10 MB.</p>
            </div>
          </div>
        </section>

        <section className="card flex flex-col gap-5 p-6 lg:col-span-7">
          <div className="flex flex-col gap-1">
            <h2 className="font-serif text-[22px] text-ink">Datos personales</h2>
            <p className="text-[14px] text-muted">Elegí cómo querés que aparezca tu nombre en la tienda.</p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold uppercase tracking-[0.06em] text-muted">Nombre visible</span>
              <input
                type="text"
                value={displayName}
                onChange={(event) => {
                  setDisplayName(event.target.value);
                  if (nameError) setNameError(null);
                  if (error || success) clearMessages();
                }}
                minLength={2}
                maxLength={80}
                required
                aria-invalid={Boolean(nameError)}
                className="w-full rounded-xl border border-line bg-bg px-4 py-2.5 text-[15px] text-ink outline-none transition focus:border-acc focus:ring-2 focus:ring-acc/20"
              />
              {nameError ? (
                <span role="alert" className="text-[13px] text-[#7a1f14]">
                  {nameError}
                </span>
              ) : (
                <span className="text-[12.5px] text-muted">Entre 2 y 80 caracteres.</span>
              )}
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold uppercase tracking-[0.06em] text-muted">
                Correo electrónico
              </span>
              <input
                type="email"
                value={me.email}
                readOnly
                disabled
                className="w-full cursor-not-allowed rounded-xl border border-line bg-tint/70 px-4 py-2.5 text-[15px] text-muted"
              />
            </label>

            <div className="pt-1">
              <button
                type="submit"
                disabled={savingName}
                className="btn btn-primary !px-5 !py-2.5 !text-[14px] disabled:opacity-60"
              >
                {savingName ? 'Guardando…' : 'Guardar cambios'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
