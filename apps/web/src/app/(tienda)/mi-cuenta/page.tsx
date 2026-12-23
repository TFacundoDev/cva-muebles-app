import type { Metadata } from 'next';
import { AccountView } from '@/modules/account/components/account-view';
import { getSettings } from '@/modules/store/services/store.server';

export const metadata: Metadata = {
  title: 'Mi cuenta',
  robots: { index: false },
};

export default async function AccountPage() {
  const settings = await getSettings();
  return <AccountView whatsappNumber={settings.whatsappNumber} />;
}
