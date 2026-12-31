import type { UserAdminDto } from '@cva/shared';
import Link from 'next/link';
import { Icon } from '@/shared/ui/ui';
import { signUpText, userName } from '../../utils/user-list';
import { PersonAvatar } from '../person-avatar';
import { CalendarLeaf } from './calendar-leaf';
import { UserChip } from './user-chips';

/**
 * One account: sign-up date, avatar, name, email, and shared photos. The whole row opens the user.
 *
 * @returns List item.
 */
export function UserRow({ user }: { user: UserAdminDto }) {
  const name = userName(user);
  return (
    <li className="group relative flex border-t border-line transition-colors first:border-t-0 focus-within:bg-bg hover:bg-bg">
      <span className="flex w-[64px] flex-none items-start justify-center bg-tint py-3 md:w-[84px]">
        <CalendarLeaf date={user.createdAt} />
      </span>
      <div className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 px-3 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-x-4 md:px-5">
        <span className="self-start sm:self-center">
          <PersonAvatar
            email={user.email}
            name={user.displayName}
            avatarUrl={user.avatarUrl}
            owner={user.role === 'owner'}
          />
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <Link
              href={`/admin/usuarios/${user.id}`}
              title={name}
              className="max-w-full truncate font-semibold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-[3px] focus-visible:after:-outline-offset-[3px] focus-visible:after:outline-acc"
            >
              {name}
            </Link>
            <UserChip user={user} />
          </span>
          <span className="text-[14px] text-muted [overflow-wrap:anywhere]">{user.email}</span>
          <span className="sr-only">{signUpText(user)}</span>
        </div>
        {user.galleryPosts > 0 && (
          <span className="col-start-2 mt-2 flex items-center gap-1.5 justify-self-start rounded-full bg-clay-soft px-2.5 py-1 text-[13px] font-semibold text-acc-dark tabular-nums sm:col-start-3 sm:mt-0">
            <Icon name="camera" size={15} />
            {user.galleryPosts === 1 ? '1 foto' : `${user.galleryPosts} fotos`}
          </span>
        )}
      </div>
      <span className="flex flex-none items-center pr-3 text-oak transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none md:pr-5">
        <Icon name="right" size={18} />
      </span>
    </li>
  );
}
