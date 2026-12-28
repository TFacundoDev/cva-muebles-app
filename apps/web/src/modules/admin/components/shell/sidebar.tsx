import Link from 'next/link';
import { Icon } from '@/shared/ui/ui';
import { UserAvatar } from '@/shared/ui/user-avatar';
import { Brand } from './brand';
import { PendingBadge } from './pending-badge';
import { ADMIN_SECTIONS, GALLERY_HREF, isActiveSection } from './sections';

/** Signed-in account as displayed by the panel navigation. */
export interface ShellAccount {
  name: string;
  avatarUrl?: string | null;
}

/** Props shared by the desktop sidebar and the phone bottom bar. */
export interface ShellNavProps {
  pathname: string;
  pending: number;
  account: ShellAccount | null;
  isOwner: boolean;
  onSignOut: () => void;
}

const CONTROL_CLASS =
  'flex min-h-11 w-full items-center gap-2.5 rounded-[10px] border border-white/20 px-3 text-[14px] font-semibold text-white transition-colors hover:border-tint hover:bg-white/10';

function WoodGrain() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 248 800"
      preserveAspectRatio="none"
      fill="none"
      stroke="#fff"
      strokeWidth={1}
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.06]"
    >
      <path d="M34 0C10 130 62 230 38 370S8 640 40 800" />
      <path d="M62 0C40 140 96 240 68 390S36 650 74 800" />
      <path d="M150 0c26 110-30 210-4 330s52 190 14 300-6 120-2 170" />
      <path d="M205 0c-30 170 34 250 8 420s10 250-6 380" />
      <path d="M232 0c-14 150 22 300 2 450s14 260 4 350" />
    </svg>
  );
}

/**
 * Desktop navigation styled as a chest of drawers: each section is a drawer front
 * and the current one is the open drawer, joined to the page. Sections are only
 * listed for the owner.
 *
 * @returns Full-height dark sidebar, hidden below the `lg` breakpoint.
 */
export function Sidebar({ pathname, pending, account, isOwner, onSignOut }: ShellNavProps) {
  return (
    <aside className="hidden w-[248px] flex-none bg-ink text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col [&_:focus-visible]:outline-tint">
      <WoodGrain />
      <div className="relative flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto py-5 [scrollbar-width:none]">
        <div className="px-4">
          <Brand />
        </div>

        {isOwner && (
          <nav aria-label="Secciones del panel">
            <ul className="flex flex-col gap-1.5 pl-3">
              {ADMIN_SECTIONS.map((section) => {
                const active = isActiveSection(section.href, pathname);
                return (
                  <li key={section.href}>
                    <Link
                      href={section.href}
                      aria-current={active ? 'page' : undefined}
                      className={`flex min-h-12 items-center gap-3 border px-3.5 text-[15px] -outline-offset-4 transition-colors ${
                        active
                          ? 'rounded-l-xl border-panel bg-panel font-semibold text-ink !outline-acc'
                          : 'mr-3 rounded-xl border-white/15 bg-white/[0.07] font-medium text-white hover:border-tint hover:bg-white/15'
                      }`}
                    >
                      <Icon name={section.icon} size={19} className={active ? 'text-acc' : 'text-white/75'} />
                      <span className="min-w-0 flex-1 truncate">{section.label}</span>
                      {section.href === GALLERY_HREF && <PendingBadge count={pending} />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}

        <div className="mt-auto flex flex-col gap-2 px-3">
          {account && (
            <div className="flex items-center gap-3 px-1 pb-2">
              <UserAvatar name={account.name} avatarUrl={account.avatarUrl} />
              <div className="flex min-w-0 flex-col leading-tight">
                <span className="truncate text-[15px] font-semibold">{account.name}</span>
                {isOwner && <span className="text-[13px] text-white/70">Dueño</span>}
              </div>
            </div>
          )}
          <Link href="/" className={CONTROL_CLASS}>
            <Icon name="store" size={18} /> Ver la tienda
          </Link>
          {account && (
            <button type="button" onClick={onSignOut} data-leaves-page className={`${CONTROL_CLASS} cursor-pointer`}>
              <Icon name="logout" size={18} /> Salir
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
