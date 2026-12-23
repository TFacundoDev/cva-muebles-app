import type { ReactNode } from 'react';

// El AuthProvider ya envuelve todo (tienda), así que las páginas de cuenta
// comparten la misma sesión y favoritos sin duplicar contexto.
export default function AccountLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
