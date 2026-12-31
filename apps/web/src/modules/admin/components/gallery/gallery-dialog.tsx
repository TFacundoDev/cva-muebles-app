import type { GalleryAdminDto } from '@cva/shared';
import Image from 'next/image';
import { useEffect, useId, useRef } from 'react';
import { Icon, Notice } from '@/shared/ui/ui';
import { PersonAvatar } from '../person-avatar';
import { WoodGrain } from '../shell/wood-grain';
import { type GalleryActionHandlers, GalleryActions } from './gallery-actions';

const ROUND_BUTTON =
  'flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-full border border-line bg-white aria-disabled:cursor-default aria-disabled:opacity-35';

/** Gives focus back to the opener, or to what is left of the screen when its card is gone. */
function restoreFocus(opener: HTMLElement | null) {
  const target =
    opener?.isConnected && opener !== document.body
      ? opener
      : document.querySelector<HTMLElement>('[data-gallery-photo], [data-gallery-title]');
  target?.focus();
}

/**
 * Large view of one customer photo with its details and moderation actions.
 * Arrow keys browse, Escape closes. While `suspended` another dialog is on top
 * and owns the keyboard.
 *
 * @returns Modal dialog.
 */
export function GalleryDialog({
  post,
  busy,
  error,
  suspended,
  onPrevious,
  onNext,
  onClose,
  ...actions
}: GalleryActionHandlers & {
  post: GalleryAdminDto;
  busy: boolean;
  error: string | null;
  suspended: boolean;
  /** `null` on the first photo. */
  onPrevious: (() => void) | null;
  /** `null` on the last photo. */
  onNext: (() => void) | null;
  onClose(): void;
}) {
  const titleId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      restoreFocus(opener);
    };
  }, []);

  // Takes focus on open and again after the confirmation on top closes.
  useEffect(() => {
    if (!suspended && !dialog.current?.contains(document.activeElement)) closeButton.current?.focus();
  }, [suspended]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (suspended || event.defaultPrevented) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
      if (event.key === 'ArrowLeft') onPrevious?.();
      if (event.key === 'ArrowRight') onNext?.();
      if (event.key !== 'Tab') return;
      // Keeps keyboard focus inside the dialog.
      const items = [...(dialog.current?.querySelectorAll<HTMLElement>('button') ?? [])];
      const edge = event.shiftKey ? items[0] : items.at(-1);
      if (document.activeElement !== edge) return;
      event.preventDefault();
      (event.shiftKey ? items.at(-1) : items[0])?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [suspended, onPrevious, onNext, onClose]);

  const name = post.product?.name ?? 'Mueble que ya no está publicado';

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex flex-col bg-panel pb-[env(safe-area-inset-bottom)] lg:flex-row"
    >
      <div className="relative min-h-0 flex-1 bg-ink">
        <Image
          src={post.imageUrl}
          alt={`Foto enviada por ${post.authorName}`}
          fill
          unoptimized
          className="object-contain"
        />
        {(onPrevious || onNext) && (
          <div className="pointer-events-none absolute inset-x-3 top-1/2 flex -translate-y-1/2 justify-between">
            <button
              type="button"
              aria-label="Foto anterior"
              aria-disabled={!onPrevious}
              onClick={() => onPrevious?.()}
              className={`pointer-events-auto ${ROUND_BUTTON}`}
            >
              <Icon name="left" />
            </button>
            <button
              type="button"
              aria-label="Foto siguiente"
              aria-disabled={!onNext}
              onClick={() => onNext?.()}
              className={`pointer-events-auto ${ROUND_BUTTON}`}
            >
              <Icon name="right" />
            </button>
          </div>
        )}
      </div>

      <div className="@container flex max-h-[55%] flex-none flex-col gap-3 p-4 lg:max-h-none lg:w-[360px]">
        <div className="relative -mx-4 -mt-4 flex items-start justify-between gap-3 overflow-hidden bg-oak p-4 text-white">
          <WoodGrain horizontal className="opacity-[0.12]" />
          <h2 id={titleId} className="relative min-w-0 self-center text-[22px] [overflow-wrap:anywhere]">
            {name}
          </h2>
          <button
            ref={closeButton}
            type="button"
            onClick={onClose}
            aria-label="Cerrar la foto"
            className={`relative text-ink focus-visible:outline-tint ${ROUND_BUTTON}`}
          >
            <Icon name="x" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto text-[15px] [overflow-wrap:anywhere] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex items-start gap-3">
            <PersonAvatar email={post.authorEmail} name={post.authorName} avatarUrl={post.authorAvatarUrl} />
            <div className="flex min-w-0 flex-col text-muted">
              <span className="font-semibold text-ink">{post.authorName}</span>
              <span>{post.authorEmail}</span>
              <span>
                {new Date(post.createdAt).toLocaleDateString('es-AR', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
            </div>
          </div>
          {post.caption && <p className="rounded-xl bg-white px-3.5 py-2.5">{post.caption}</p>}
          <p className="flex items-center gap-2 text-[14px] text-muted">
            <Icon name="check" size={16} className="text-pine" /> Aceptó la publicación
          </p>
        </div>
        {error && <Notice kind="error">{error}</Notice>}
        <GalleryActions post={post} busy={busy} {...actions} />
      </div>
    </div>
  );
}
