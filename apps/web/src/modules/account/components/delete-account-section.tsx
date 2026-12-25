'use client';

import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { errorMessage } from '@/shared/api/browser-client';
import { Icon, Notice } from '@/shared/ui/ui';

const CONFIRM_WORD = 'ELIMINAR';

/**
 * Account deletion section requiring a typed confirmation word to prevent accidental taps.
 *
 * @param props - Component properties.
 * @returns Rendered account deletion card.
 */
export function DeleteAccountSection({
  isOwner,
  onDelete,
}: {
  /** Whether the signed-in user is the store owner (clarifies catalog retention). */
  isOwner: boolean;
  /** Callback that permanently deletes the user's account data. */
  onDelete: () => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = word.trim().toUpperCase() === CONFIRM_WORD;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onDelete();
    } catch (cause) {
      setError(errorMessage(cause));
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="delete-account-title" className="card flex flex-col gap-4 p-6">
      <div className="flex flex-col gap-2 text-[14px] text-muted">
        <h2 id="delete-account-title" className="font-serif text-[22px] text-ink">
          Eliminar mi cuenta
        </h2>
        <p>
          Se borran para siempre tu perfil, tus favoritos, tu foto de perfil y todas las fotos que subiste, incluso las
          publicadas en la galería. No se puede deshacer.
        </p>
        <p>
          Tu cuenta de Google no se toca. Si volvés a ingresar, arrancás con una cuenta nueva y vacía.{' '}
          <Link href="/privacidad" className="text-acc underline">
            Ver política de privacidad
          </Link>
        </p>
        {isOwner && <p>Los muebles y el catálogo de la tienda no se borran.</p>}
      </div>

      {error && <Notice kind="error">{error}</Notice>}

      {confirming ? (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label className="flex max-w-sm flex-col gap-1.5">
            <span className="text-[13.5px] text-ink">Escribí {CONFIRM_WORD} para confirmar</span>
            <input
              value={word}
              onChange={(event) => setWord(event.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              className="field"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={!ready || busy}
              className="btn bg-[#b42318] text-white hover:bg-[#912018] disabled:opacity-60"
            >
              {busy ? 'Eliminando…' : 'Eliminar definitivamente'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setConfirming(false);
                setWord('');
                setError(null);
              }}
              className="btn btn-outline"
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <div>
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="btn btn-outline !border-[#e5b3ab] !px-4 !py-2 !text-[14px] !text-[#7a1f14] hover:!bg-[#f8dad5]/40"
          >
            <Icon name="trash" size={16} /> Eliminar mi cuenta
          </button>
        </div>
      )}
    </section>
  );
}
