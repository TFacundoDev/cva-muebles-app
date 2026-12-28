'use client';

import type { GalleryCountsDto, StoreSettingsDto } from '@cva/shared';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { useApiData, useAuth } from '@/shared/auth/auth-context';
import { Notice, Spinner } from '@/shared/ui/ui';
import { GALLERY_CHANGED, LOGO_CHANGED } from '../constants/events';
import { ADMIN_PATHS } from '../services/admin.client';
import { BottomBar } from './shell/bottom-bar';
import { Sidebar } from './shell/sidebar';
import { TopBar } from './shell/top-bar';

export { GALLERY_CHANGED };

/**
 * Admin panel shell. Decides what to render based on session state: login,
 * "no access", or the panel. This is only for UX convenience: real protection
 * lives in the API, which rejects any /admin request without an owner token.
 *
 * @returns The admin layout shell, login passthrough, or access-denied state.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const { status, me, signOut } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const isLogin = pathname === '/admin/login';
  const isOwner = status === 'user' && me?.role === 'owner';
  const counts = useApiData<GalleryCountsDto>(isOwner ? ADMIN_PATHS.galleryCounts : null);

  useEffect(() => {
    if (status === 'guest' && !isLogin) router.replace('/admin/login');
    if (isOwner && isLogin) router.replace('/admin');
  }, [status, isLogin, isOwner, router]);

  const settings = useApiData<StoreSettingsDto>(isOwner ? ADMIN_PATHS.settings : null);
  const logoUrl = settings.data?.logoUrl;

  const reloadCounts = counts.reload;
  useEffect(() => {
    const onChange = () => void reloadCounts();
    window.addEventListener(GALLERY_CHANGED, onChange);
    return () => window.removeEventListener(GALLERY_CHANGED, onChange);
  }, [reloadCounts]);

  const reloadSettings = settings.reload;
  useEffect(() => {
    const onChange = () => void reloadSettings();
    window.addEventListener(LOGO_CHANGED, onChange);
    return () => window.removeEventListener(LOGO_CHANGED, onChange);
  }, [reloadSettings]);

  const pending = counts.data?.pending ?? 0;
  if (isLogin) {
    if (isOwner) return null;
    return <>{children}</>;
  }

  let body: ReactNode;
  if (status === 'loading') {
    body = <Spinner label="Comprobando tu sesión…" />;
  } else if (status === 'guest') {
    body = <Spinner label="Redirigiendo al ingreso…" />;
  } else if (!isOwner) {
    body = (
      <div className="flex max-w-[520px] flex-col gap-4 pt-6">
        <h1 className="text-[32px]">Tu cuenta no tiene acceso al panel</h1>
        <Notice>
          Entraste como {me?.email}. El panel es solo para el dueño del negocio. Si sos vos, pedí que agreguen tu email
          a la lista de dueños (OWNER_EMAILS) de la API.
        </Notice>
        <div>
          <button type="button" onClick={() => void signOut()} className="btn btn-outline">
            Salir y entrar con otra cuenta
          </button>
        </div>
      </div>
    );
  } else {
    body = children;
  }

  const navProps = {
    pathname,
    pending,
    account: status === 'user' && me ? { name: me.displayName, avatarUrl: me.avatarUrl } : null,
    onSignOut: () => void signOut(),
  };

  // From `lg` up navigation is the sidebar; below it, a top bar plus the fixed bottom bar.
  return (
    <div className="flex min-h-screen flex-col bg-panel lg:flex-row">
      <Sidebar {...navProps} isOwner={isOwner} logoUrl={logoUrl} />
      <TopBar logoUrl={logoUrl} />
      <main className="flex min-w-0 flex-1 flex-col gap-6 px-4 pb-[calc(96px+env(safe-area-inset-bottom))] pt-6 md:px-9 md:pt-9 lg:pb-20">
        {body}
      </main>
      {isOwner && <BottomBar {...navProps} />}
    </div>
  );
}
