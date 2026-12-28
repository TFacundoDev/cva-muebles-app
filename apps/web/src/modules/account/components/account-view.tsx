'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/shared/auth/auth-context';
import { useFavorites } from '@/shared/favorites/favorites-context';
import { Icon } from '@/shared/ui/ui';
import { UserAvatar } from '@/shared/ui/user-avatar';
import { useMyGallery } from '../hooks/use-my-gallery';
import { deleteAccount } from '../services/account.client';
import { DeleteAccountSection } from './delete-account-section';
import { FavoritesTab } from './favorites-tab';
import { MyGalleryTab } from './my-gallery-tab';
import { ProfileTab } from './profile-tab';

type AccountTab = 'favorites' | 'profile' | 'gallery';

/**
 * Customer account dashboard displaying saved favorites, profile settings, and gallery submissions.
 * Redirects unauthenticated users to the sign-in page unless account deletion is in progress.
 *
 * @param props - Component properties.
 * @returns Rendered account view, loading skeleton, or sign-in prompt.
 */
export function AccountView({
  whatsappNumber,
}: {
  /** Store WhatsApp number used to compose favorite inquiries. */
  whatsappNumber: string;
}) {
  const auth = useAuth();
  const router = useRouter();
  const { count: favoritesCount } = useFavorites();
  const myGallery = useMyGallery();
  const [activeTab, setActiveTab] = useState<AccountTab>('favorites');

  // Redirect to home after account deletion; otherwise signing out would route to /ingresar.
  const leaving = useRef(false);

  useEffect(() => {
    if (auth.status === 'guest' && !leaving.current) {
      router.replace('/ingresar?next=/mi-cuenta');
    }
  }, [auth.status, router]);

  async function handleSignOut() {
    await auth.signOut();
    router.push('/');
  }

  async function handleDeleteAccount() {
    await deleteAccount(auth.api);
    leaving.current = true;
    // Even if sign-out fails, the account data has already been deleted.
    await auth.signOut().catch(() => undefined);
    router.push('/');
  }

  if (auth.status === 'loading') {
    return (
      <section className="wrap flex flex-col gap-6 pt-8 md:pt-12" aria-busy="true" aria-label="Cargando tu cuenta">
        <div className="h-32 animate-pulse rounded-2xl border border-line bg-tint/60" />
        <div className="h-12 w-full max-w-md animate-pulse rounded-xl bg-tint/60" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          <div className="h-56 animate-pulse rounded-xl bg-tint/50" />
          <div className="h-56 animate-pulse rounded-xl bg-tint/50" />
          <div className="hidden h-56 animate-pulse rounded-xl bg-tint/50 lg:block" />
        </div>
      </section>
    );
  }

  if (auth.status === 'guest' || !auth.me) {
    return (
      <section className="wrap flex justify-center pt-12 md:pt-16">
        <div className="card flex w-full max-w-md flex-col items-center gap-4 p-8 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-tint text-acc">
            <Icon name="user" size={24} />
          </span>
          <h1 className="font-serif text-[26px] text-ink">Ingresá a tu cuenta</h1>
          <p className="text-[15px] text-muted">
            Para ver tus muebles favoritos, editar tu perfil y revisar tus fotos en la galería.
          </p>
          <Link href="/ingresar?next=/mi-cuenta" className="btn btn-primary mt-1">
            Ingresar
          </Link>
        </div>
      </section>
    );
  }

  const { me } = auth;
  const tabs: Array<{ id: AccountTab; label: string; icon: 'heart' | 'user' | 'camera' }> = [
    { id: 'favorites', label: `Mis favoritos (${favoritesCount})`, icon: 'heart' },
    { id: 'profile', label: 'Mi perfil', icon: 'user' },
    { id: 'gallery', label: `Mis fotos (${myGallery.posts.length})`, icon: 'camera' },
  ];

  return (
    <section className="wrap flex flex-col gap-6 pt-8 md:gap-8 md:pt-12">
      <header className="relative overflow-hidden rounded-2xl border border-line bg-[#f2ece3] p-6 shadow-sm md:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4 md:gap-5">
            <UserAvatar size="lg" name={me.displayName} avatarUrl={me.avatarUrl} className="ring-2 ring-white/80" />
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="eyebrow">Mi cuenta</span>
              <h1 className="truncate font-serif text-[26px] leading-tight text-ink md:text-[32px]">
                {me.displayName}
              </h1>
              <p className="truncate text-[14px] text-muted">{me.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
            {me.role === 'owner' && (
              <Link
                href="/admin"
                className="btn border-ink bg-ink !px-4 !py-2.5 !text-[14px] text-[#faf8f5] hover:bg-ink/90"
              >
                <Icon name="home" size={16} /> Ir al panel
              </Link>
            )}
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="btn btn-outline !bg-white/85 !px-4 !py-2.5 !text-[14px] hover:!bg-white"
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </header>

      <div
        role="tablist"
        aria-label="Secciones de mi cuenta"
        className="flex justify-between border-b border-line pb-px sm:justify-start sm:gap-1.5"
      >
        {tabs.map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`panel-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center gap-1 border-b-2 px-2 whitespace-nowrap py-2.5 text-[14px] font-medium sm:flex-row sm:gap-2 sm:px-4 sm:py-3 sm:text-[15px] transition-colors ${
                selected
                  ? 'border-acc text-acc'
                  : 'border-transparent text-muted hover:border-line hover:text-ink'
              }`}
            >
              <Icon name={tab.icon} size={17} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id={`panel-${activeTab}`} aria-labelledby={`tab-${activeTab}`}>
        {activeTab === 'favorites' && <FavoritesTab whatsappNumber={whatsappNumber} />}
        {activeTab === 'profile' && (
          <div className="flex flex-col gap-6">
            <ProfileTab me={me} />
            <DeleteAccountSection isOwner={me.role === 'owner'} onDelete={handleDeleteAccount} />
          </div>
        )}
        {activeTab === 'gallery' && (
          <MyGalleryTab
            posts={myGallery.posts}
            loading={myGallery.loading}
            error={myGallery.error}
            onRetry={() => void myGallery.reload()}
            onDelete={myGallery.remove}
          />
        )}
      </div>
    </section>
  );
}
