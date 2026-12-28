import { UserAvatar } from '@/shared/ui/user-avatar';
import { colorSlot } from '../utils/user-list';

const TONES = ['!bg-oak', '!bg-pine', '!bg-river', '!bg-acc'];

/**
 * Avatar with a stable color per person; owners are always walnut. Decorative: the
 * name has to be written beside it.
 *
 * @returns Avatar hidden from assistive technology.
 */
export function PersonAvatar({
  email,
  name,
  avatarUrl,
  owner = false,
  size,
}: {
  email: string;
  name: string;
  avatarUrl: string | null;
  owner?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const tone = owner ? '!bg-walnut' : TONES[colorSlot(email, TONES.length)];
  return (
    <span aria-hidden="true" className="flex flex-none">
      <UserAvatar name={name.trim() || email} avatarUrl={avatarUrl} size={size} className={`${tone} !text-white`} />
    </span>
  );
}
