import type { Metadata } from 'next';
import { AccountPanel } from '@/modules/auth';

export const metadata: Metadata = { title: 'Ingresar', robots: { index: false } };

export default function SignInPage() {
  return (
    <section className="wrap py-10 md:py-16">
      <AccountPanel />
    </section>
  );
}
