import type { ReactNode } from 'react';

// AuthProvider already wraps (tienda), so account pages
// share the same session and favorites without duplicating context.
export default function AccountLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
