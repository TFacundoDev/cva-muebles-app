'use client';

import { GALLERY_STATUS_LABELS, IMAGE_CONTENT_TYPES } from '@cva/shared';
import Image from 'next/image';
import Link from 'next/link';
import { useRef } from 'react';
import { LoginPanel } from '@/modules/auth';
import { DevModeInfoButton } from '@/shared/ui/dev-mode-info-button';
import { Icon, Notice, Spinner } from '@/shared/ui/ui';
import { useUploadPhoto } from '../hooks/use-upload-photo';

const STEPS = [
  { n: '1', text: 'Entrá con tu cuenta' },
  { n: '2', text: 'Elegí tu mueble y subí una foto' },
  { n: '3', text: 'La publicamos en la galería' },
] as const;

const STATUS_BADGES: Record<string, { label: string; className: string }> = {
  pending: {
    label: 'Pendiente',
    className: 'border-[#e7d09c] bg-[#fbf3df] text-[#7a520c]',
  },
  approved: {
    label: 'Publicada',
    className: 'border-[#b5d9c1] bg-[#dcefe2] text-[#17502f]',
  },
  rejected: {
    label: 'Rechazada',
    className: 'border-[#e5b3ab] bg-[#f8dad5] text-[#7a1f14]',
  },
};

/**
 * Customer gallery submission flow (`/galeria/subir`).
 * Prompts unauthenticated visitors to sign in, then presents the photo upload form and submission history.
 *
 * @returns Loading spinner, sign-in card, or upload form alongside previous submissions.
 */
export function UploadPhotoForm() {
  const {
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
  } = useUploadPhoto();
  const inputRef = useRef<HTMLInputElement>(null);

  if (status === 'loading') return <Spinner />;

  if (status !== 'user') {
    return (
      <div className="mx-auto w-full max-w-[820px] overflow-hidden rounded-2xl border border-line bg-white shadow-[0_20px_50px_-20px_rgba(31,27,24,0.18)] md:grid md:grid-cols-[1fr_1.1fr]">
        <div className="relative flex flex-col justify-between gap-6 bg-ink p-6 text-[#faf8f5] md:p-8">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div
              className="absolute -right-12 -top-12 h-40 w-40 rounded-full opacity-35 blur-2xl md:h-48 md:w-48"
              style={{ background: 'radial-gradient(circle, rgba(158, 74, 40, 0.8) 0%, transparent 70%)' }}
            />
          </div>

          <div className="relative z-20 flex items-center justify-between gap-3">
            <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#e08c69]">
              Galería de clientes
            </span>
            <DevModeInfoButton />
          </div>

          <div className="relative z-10 flex flex-col gap-3">
            <h1 className="font-serif text-[30px] font-bold leading-tight text-[#faf8f5] md:text-[36px]">
              Subí tu foto
            </h1>
            <p className="text-[15px] leading-relaxed text-white/75">
              Mostranos cómo quedó tu mueble. La revisamos antes de publicarla.
            </p>
          </div>

          <ol className="relative z-10 flex flex-col gap-3 border-t border-white/10 pt-5 text-[14px] text-white/85">
            {STEPS.map((step) => (
              <li key={step.n} className="flex items-center gap-3">
                <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full border border-[#e08c69]/50 bg-[#e08c69]/15 text-[12px] font-semibold text-[#e08c69]">
                  {step.n}
                </span>
                <span>{step.text}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="flex w-full flex-col justify-center bg-white p-6 md:p-9">
          <div className="mb-5 flex flex-col gap-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Acceso</p>
            <h2 className="font-serif text-[24px] font-bold leading-tight text-ink">Iniciá sesión</h2>
            <p className="text-[14px] leading-relaxed text-muted">
              Para subir una foto necesitás entrar con tu cuenta. Solo usamos tu nombre para mostrarlo junto a la foto.
            </p>
          </div>

          <LoginPanel hideDevInfo />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-1.5">
          <span className="eyebrow">Galería de clientes</span>
          <h1 className="font-serif text-[32px] font-bold leading-tight text-ink md:text-[42px]">Subí tu foto</h1>
          <p className="text-[15px] text-muted">Mostranos cómo quedó tu mueble. La revisamos antes de publicarla.</p>
        </div>
        <div className="inline-flex w-fit flex-wrap items-center gap-x-3 gap-y-1 rounded-full border border-line bg-white px-4 py-2 text-[14px] text-muted shadow-xs">
          <span>Entraste como {me?.displayName}.</span>
          <button
            type="button"
            onClick={() => void signOut()}
            className="font-semibold text-acc transition-colors hover:text-acc-dark hover:underline"
          >
            Salir
          </button>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-line bg-white p-6 shadow-sm md:p-7 lg:col-span-7">
          {sent ? (
            <div className="flex flex-col gap-4">
              <Notice kind="ok">
                ¡Gracias! Recibimos tu foto. La revisamos antes de publicarla en la galería.{' '}
                <button type="button" onClick={() => setSent(false)} className="font-semibold underline">
                  Subir otra
                </button>
              </Notice>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link href="/galeria" className="btn btn-outline">
                  Ver la galería
                </Link>
                <button type="button" onClick={() => setSent(false)} className="btn btn-primary">
                  Subir otra foto
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-5">
              <div>
                <label htmlFor="foto-mueble" className="label">
                  ¿Qué mueble es?
                </label>
                <select
                  id="foto-mueble"
                  required
                  value={productId}
                  onChange={(event) => setProductId(event.target.value)}
                  className="field !rounded-full !px-5"
                >
                  <option value="">Elegí el mueble</option>
                  {products.data?.items.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="label">Tu foto</span>
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragging(false);
                    choose(event.dataTransfer.files[0]);
                  }}
                  className={`group flex min-h-[180px] w-full cursor-pointer flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed p-5 text-[14px] text-muted transition-colors ${
                    dragging ? 'border-acc bg-tint' : 'border-line bg-bg/60 hover:border-acc/60 hover:bg-tint/50'
                  }`}
                >
                  {preview ? (
                    <>
                      <Image
                        src={preview}
                        alt="Vista previa de tu foto"
                        width={520}
                        height={260}
                        unoptimized
                        className="h-auto max-h-[260px] w-auto max-w-full rounded-xl object-contain shadow-sm"
                      />
                      <span className="font-medium text-acc group-hover:underline">Tocá para cambiarla</span>
                    </>
                  ) : (
                    <>
                      <span className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-white text-acc shadow-xs transition-transform group-hover:scale-105">
                        <Icon name="photo" size={22} />
                      </span>
                      <span className="font-medium text-ink">Tocá para elegir una foto, o arrastrala acá</span>
                      <span className="text-[12px] text-muted">JPG, PNG o WebP · hasta 10 MB</span>
                    </>
                  )}
                </button>
                <input
                  ref={inputRef}
                  type="file"
                  accept={IMAGE_CONTENT_TYPES.join(',')}
                  className="sr-only"
                  aria-label="Elegir foto"
                  onChange={(event) => choose(event.target.files?.[0])}
                />
              </div>

              <div>
                <label htmlFor="foto-comentario" className="label">
                  Comentario <span className="font-normal text-muted">(opcional)</span>
                </label>
                <input
                  id="foto-comentario"
                  value={caption}
                  maxLength={200}
                  onChange={(event) => setCaption(event.target.value)}
                  placeholder="Ej.: Quedó perfecto en el living"
                  className="field"
                />
              </div>

              <label className="flex cursor-pointer gap-3 rounded-xl border border-line/80 bg-bg/70 p-3.5 text-[13px] leading-snug text-muted">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  className="mt-0.5 h-[18px] w-[18px] flex-none accent-acc"
                />
                <span>
                  Acepto que se publique mi foto en la galería junto a mi nombre de pila. Sin caras ni datos personales
                  a la vista. Puedo pedir que la quiten cuando quiera.
                </span>
              </label>

              {progress !== null && (
                <div className="flex flex-col gap-1.5" aria-live="polite">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-tint">
                    <div
                      className="h-full rounded-full bg-acc transition-[width] duration-150"
                      style={{ width: `${Math.round(progress * 100)}%` }}
                    />
                  </div>
                  <span className="text-[12px] font-medium text-muted">
                    Subiendo foto… {Math.round(progress * 100)}%
                  </span>
                </div>
              )}

              {error && <Notice kind="error">{error}</Notice>}

              <button
                type="submit"
                disabled={!file || !productId || !consent || progress !== null}
                className="btn btn-primary w-full"
              >
                {progress !== null ? `Subiendo… ${Math.round(progress * 100)}%` : 'Enviar para aprobación'}
              </button>
            </form>
          )}
        </div>

        <aside className="rounded-2xl border border-line bg-white p-6 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between gap-2 pb-4">
            <h2 className="font-serif text-[22px] font-semibold text-ink">Tus fotos enviadas</h2>
            {mine.data && mine.data.length > 0 && (
              <span className="rounded-full bg-tint px-2.5 py-0.5 text-[12px] font-semibold text-muted">
                {mine.data.length}
              </span>
            )}
          </div>

          {mine.data && mine.data.length > 0 ? (
            <ul className="flex flex-col">
              {mine.data.map((post) => {
                const badge = STATUS_BADGES[post.status] ?? {
                  label: GALLERY_STATUS_LABELS[post.status],
                  className: 'border-line bg-tint text-ink',
                };
                return (
                  <li key={post.id} className="flex items-center gap-3.5 border-t border-line py-3.5 first:pt-3.5">
                    <Image
                      src={post.imageUrl}
                      alt=""
                      width={74}
                      height={56}
                      unoptimized
                      className="h-14 w-[74px] flex-none rounded-lg bg-tint object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-medium text-ink">
                        {post.product ? (
                          <Link
                            href={`/muebles/${post.product.categorySlug}/${post.product.slug}`}
                            className="hover:underline"
                          >
                            {post.product.name}
                          </Link>
                        ) : (
                          'Mueble'
                        )}
                      </p>
                      {post.caption && <p className="truncate text-[12px] text-muted">{post.caption}</p>}
                    </div>
                    <span
                      className={`flex-none rounded-full border px-2.5 py-1 text-[12px] font-semibold ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line bg-bg/60 px-4 py-8 text-center">
              <Icon name="photo" size={24} className="text-muted" />
              <p className="text-[14px] font-medium text-ink">Todavía no enviaste fotos</p>
              <p className="max-w-[26ch] text-[13px] text-muted">
                Cuando subas tu primera foto vas a poder ver su estado acá.
              </p>
            </div>
          )}

          <div className="mt-5 flex items-center justify-between border-t border-line pt-4 text-[13px]">
            <Link href="/galeria" className="font-medium text-muted transition-colors hover:text-ink hover:underline">
              Ver galería
            </Link>
            <button
              type="button"
              onClick={() => void signOut()}
              className="font-semibold text-acc transition-colors hover:text-acc-dark hover:underline"
            >
              Cerrar sesión
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
