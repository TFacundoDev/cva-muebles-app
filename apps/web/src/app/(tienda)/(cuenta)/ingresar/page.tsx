import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AccountPanel } from '@/modules/auth';
import { Spinner } from '@/shared/ui/ui';

export const metadata: Metadata = { title: 'Ingresar', robots: { index: false } };

export default function SignInPage() {
  return (
    <section className="wrap py-10 md:py-16">
      <Suspense
        fallback={
          <div className="mx-auto flex w-full max-w-[800px] justify-center py-8">
            <Spinner />
          </div>
        }
      >
        <AccountPanel />
      </Suspense>
    </section>
  );
}
