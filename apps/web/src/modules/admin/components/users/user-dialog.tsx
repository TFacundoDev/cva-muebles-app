'use client';

import type { UserAdminDto, UserCreate } from '@cva/shared';
import { type FormEvent, useId, useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/browser-client';
import { Notice } from '@/shared/ui/ui';
import { type UserFormErrors, validateUser } from '../../utils/user-form';
import { Modal } from '../modal';

/**
 * Form to add a user or edit one. The email can only be written before the person signs in:
 * afterwards it is the one of their Google account.
 *
 * @returns Modal dialog that closes itself after saving.
 */
export function UserDialog({
  user,
  onSubmit,
  onClose,
}: {
  /** User being edited, or `null` to add one. */
  user: UserAdminDto | null;
  /** Saves the values. A rejection keeps the dialog open and shows why. */
  onSubmit(values: UserCreate): Promise<void>;
  onClose(): void;
}) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<UserCreate>({
    displayName: user?.displayName ?? '',
    email: user?.email ?? '',
  });
  const [errors, setErrors] = useState<UserFormErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const emailLocked = user !== null && !user.pending;

  const fields: { name: keyof UserCreate; label: string; type: string; hint?: string; locked?: boolean }[] = [
    { name: 'displayName', label: 'Nombre', type: 'text' },
    {
      name: 'email',
      label: 'Email',
      type: 'email',
      hint: emailLocked ? 'Es el de su cuenta de Google.' : 'El de la cuenta de Google con la que va a entrar.',
      locked: emailLocked,
    },
  ];

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (running.current) return;
    const result = validateUser(values);
    if (result.errors) {
      setErrors(result.errors);
      const invalid = result.errors.displayName ? 'displayName' : 'email';
      form.current?.querySelector<HTMLInputElement>(`[name="${invalid}"]`)?.focus();
      return;
    }
    running.current = true;
    setBusy(true);
    setFailure(null);
    try {
      await onSubmit(result.data);
      onClose();
    } catch (cause) {
      setFailure(errorMessage(cause));
      setBusy(false);
      running.current = false;
    }
  }

  return (
    <Modal title={user ? 'Editar usuario' : 'Nuevo usuario'} busy={busy} onClose={onClose}>
      <form
        ref={form}
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-4 overflow-y-auto p-5"
      >
        {fields.map(({ name, label, type, hint, locked }) => (
          <div key={name}>
            <label htmlFor={`${id}-${name}`} className="label">
              {label}
            </label>
            <input
              id={`${id}-${name}`}
              name={name}
              type={type}
              autoComplete="off"
              maxLength={name === 'email' ? 254 : 80}
              value={values[name]}
              readOnly={locked}
              aria-invalid={errors[name] ? true : undefined}
              aria-describedby={`${id}-${name}-help`}
              onChange={(event) => {
                setValues((current) => ({ ...current, [name]: event.target.value }));
                setErrors((current) => ({ ...current, [name]: undefined }));
              }}
              className={`field ${locked ? '!bg-tint text-muted' : ''}`}
            />
            <p
              id={`${id}-${name}-help`}
              className={errors[name] ? 'mt-1.5 text-[13px] font-semibold text-[#9b2c1f]' : 'hint'}
            >
              {errors[name] ?? hint}
            </p>
          </div>
        ))}
        {failure && <Notice kind="error">{failure}</Notice>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" disabled={busy} onClick={onClose} className="btn btn-outline">
            Cancelar
          </button>
          <button type="submit" disabled={busy} className="btn btn-primary">
            {busy ? 'Guardando…' : user ? 'Guardar' : 'Crear usuario'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
