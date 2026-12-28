'use client';

import { type ProfileUpdate, profileUpdateSchema, type UserAdminDto } from '@cva/shared';
import { type FormEvent, useId, useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/browser-client';
import { Notice } from '@/shared/ui/ui';
import { Modal } from '../modal';

/**
 * Form to edit a user's name. The email is shown but locked: it is the one of their Google account.
 *
 * @returns Modal dialog that closes itself after saving.
 */
export function UserDialog({
  user,
  onSubmit,
  onClose,
}: {
  user: UserAdminDto;
  /** Saves the name. A rejection keeps the dialog open and shows why. */
  onSubmit(values: ProfileUpdate): Promise<void>;
  onClose(): void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [displayName, setDisplayName] = useState(user.displayName);
  const [invalid, setInvalid] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (running.current) return;
    const parsed = profileUpdateSchema.safeParse({ displayName });
    if (!parsed.success) {
      setInvalid(parsed.error.issues[0].message);
      input.current?.focus();
      return;
    }
    running.current = true;
    setBusy(true);
    setFailure(null);
    try {
      await onSubmit(parsed.data);
      onClose();
    } catch (cause) {
      setFailure(errorMessage(cause));
      setBusy(false);
      running.current = false;
    }
  }

  return (
    <Modal title="Editar usuario" busy={busy} onClose={onClose}>
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4 overflow-y-auto p-5">
        <div>
          <label htmlFor={`${id}-name`} className="label">
            Nombre
          </label>
          <input
            ref={input}
            id={`${id}-name`}
            autoComplete="off"
            maxLength={80}
            value={displayName}
            aria-invalid={invalid ? true : undefined}
            aria-describedby={invalid ? `${id}-name-error` : undefined}
            onChange={(event) => {
              setDisplayName(event.target.value);
              setInvalid(null);
            }}
            className="field"
          />
          {invalid && (
            <p id={`${id}-name-error`} className="mt-1.5 text-[13px] font-semibold text-[#9b2c1f]">
              {invalid}
            </p>
          )}
        </div>
        <div>
          <label htmlFor={`${id}-email`} className="label">
            Email
          </label>
          <input
            id={`${id}-email`}
            type="email"
            value={user.email}
            readOnly
            aria-describedby={`${id}-email-help`}
            className="field !bg-tint text-muted"
          />
          <p id={`${id}-email-help`} className="hint">
            Es el de su cuenta de Google.
          </p>
        </div>
        {failure && <Notice kind="error">{failure}</Notice>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" disabled={busy} onClick={onClose} className="btn btn-outline">
            Cancelar
          </button>
          <button type="submit" disabled={busy} className="btn btn-primary">
            {busy ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
