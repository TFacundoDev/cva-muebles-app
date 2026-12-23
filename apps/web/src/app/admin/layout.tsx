import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AdminShell } from '@/modules/admin/components/admin-shell';
import { AuthProvider } from '@/shared/auth/auth-context';

export const metadata: Metadata = {
  title: { default: 'Panel', template: '%s · Panel CVA' },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <AdminShell>{children}</AdminShell>
    </AuthProvider>
  );
}
