import type { UserAdminDto } from '@cva/shared';
import { Icon } from '@/shared/ui/ui';

const CHIP = 'flex flex-none items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap';

/**
 * Marks the accounts that own the store.
 *
 * @returns Chip, or nothing for regular customers.
 */
export function UserChip({ user }: { user: UserAdminDto }) {
  if (user.role !== 'owner') return null;
  return (
    <span className={`${CHIP} bg-walnut text-white ring-1 ring-white/25`}>
      <Icon name="store" size={12} /> Dueño
    </span>
  );
}
