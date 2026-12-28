import type { UserAdminDto } from '@cva/shared';
import { Icon } from '@/shared/ui/ui';

const CHIP = 'flex flex-none items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap';

/**
 * What makes a user different from a regular customer: owning the store, or not having signed in yet.
 *
 * @returns Chip, or nothing for regular customers.
 */
export function UserChip({ user }: { user: UserAdminDto }) {
  if (user.role === 'owner') {
    return (
      <span className={`${CHIP} bg-walnut text-white ring-1 ring-white/25`}>
        <Icon name="store" size={12} /> Dueño
      </span>
    );
  }
  if (user.pending) {
    return (
      <span className={`${CHIP} bg-river-soft text-river`}>
        <Icon name="clock" size={12} /> Sin entrar
      </span>
    );
  }
  return null;
}
