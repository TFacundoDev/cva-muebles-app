'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '@/shared/ui/ui';
import { UserAvatar } from '@/shared/ui/user-avatar';
import { PendingBadge } from './pending-badge';
import { ADMIN_SECTIONS, GALLERY_HREF, isActiveSection } from './sections';
import type { ShellNavProps } from './sidebar';

const SLOT_CLASS =
  'relative flex min-h-[60px] w-full min-w-0 flex-col items-center justify-center gap-1 rounded-b-2xl text-[11.5px] leading-none -outline-offset-4 transition-colors';

const slotState = (active: boolean) =>
  active
    ? 'bg-panel font-semibold text-ink focus-visible:outline-acc'
    : 'font-medium text-white hover:bg-white/10 focus-visible:outline-tint';

const MENU_ITEM_CLASS =
  'flex min-h-11 w-full items-center gap-3 rounded-lg px-2.5 text-[15px] font-medium transition-colors hover:bg-tint';

/**
 * Phone and tablet navigation: four sections plus a "Más" panel holding the rest
 * and the account actions. The panel closes on Escape, outside presses and navigation.
 *
 * @returns Fixed bottom bar, hidden from the `lg` breakpoint up.
 */
export function BottomBar({ pathname, pending, account, onSignOut }: Omit<ShellNavProps, 'isOwner'>) {
  const [open, setOpen] = useState(false);
  const [openedOn, setOpenedOn] = useState(pathname);
  const panelId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const moreSections = ADMIN_SECTIONS.filter((section) => !section.inBottomBar);
  const moreActive = moreSections.some((section) => isActiveSection(section.href, pathname));

  // Adjusted during render so the panel never paints on the page navigated to.
  if (openedOn !== pathname) {
    setOpenedOn(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  return (
    <nav
      aria-label="Secciones del panel"
      className="fixed inset-x-0 bottom-0 z-40 bg-ink pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="grid grid-cols-5 px-1">
        {ADMIN_SECTIONS.filter((section) => section.inBottomBar).map((section) => {
          const active = isActiveSection(section.href, pathname);
          return (
            <li key={section.href} className="min-w-0 pb-1">
              <Link
                href={section.href}
                aria-current={active ? 'page' : undefined}
                className={`${SLOT_CLASS} ${slotState(active)}`}
              >
                <Icon name={section.icon} size={21} className={active ? 'text-acc' : undefined} />
                <span className="max-w-full truncate">{section.label}</span>
                {/* Last in the DOM so it is announced after the label; drawn over the icon. */}
                {section.href === GALLERY_HREF && (
                  <span className="absolute left-1/2 top-1 ml-1.5 flex">
                    <PendingBadge count={pending} />
                  </span>
                )}
              </Link>
            </li>
          );
        })}
        <li className="min-w-0 pb-1">
          <button
            ref={buttonRef}
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            aria-current={moreActive ? 'true' : undefined}
            onClick={() => setOpen((value) => !value)}
            className={`${SLOT_CLASS} cursor-pointer ${slotState(moreActive)}`}
          >
            <Icon name="more" size={21} className={moreActive ? 'text-acc' : undefined} />
            <span>Más</span>
          </button>
        </li>
      </ul>

      <div
        ref={panelRef}
        id={panelId}
        hidden={!open}
        className="card absolute bottom-full right-2 mb-2 flex w-[248px] max-w-[calc(100vw-16px)] flex-col gap-1 p-2 shadow-lg"
      >
        {account && (
          <div className="flex items-center gap-3 border-b border-line px-2.5 pb-2 pt-1">
            <UserAvatar name={account.name} avatarUrl={account.avatarUrl} size="sm" />
            <span className="min-w-0 truncate text-[15px] font-semibold">{account.name}</span>
          </div>
        )}
        {moreSections.map((section) => {
          const active = isActiveSection(section.href, pathname);
          return (
            <Link
              key={section.href}
              href={section.href}
              aria-current={active ? 'page' : undefined}
              onClick={() => setOpen(false)}
              className={`${MENU_ITEM_CLASS} ${active ? 'bg-tint' : ''}`}
            >
              <Icon name={section.icon} size={19} className={active ? 'text-acc' : 'text-muted'} />
              {section.label}
            </Link>
          );
        })}
        <Link href="/" onClick={() => setOpen(false)} className={MENU_ITEM_CLASS}>
          <Icon name="store" size={19} className="text-muted" />
          Ver la tienda
        </Link>
        <button type="button" onClick={onSignOut} data-leaves-page className={`${MENU_ITEM_CLASS} cursor-pointer`}>
          <Icon name="logout" size={19} className="text-muted" />
          Salir
        </button>
      </div>
    </nav>
  );
}
