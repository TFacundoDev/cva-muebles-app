import type { UserAdminDto } from '@cva/shared';
import { UserAvatar } from '@/shared/ui/user-avatar';
import { memberSince } from '../../utils/user-list';
import { USER_ROW } from './user-columns';

/**
 * One account: avatar, name, email, shared photos, and sign-up month.
 *
 * @returns List item.
 */
export function UserRow({ user }: { user: UserAdminDto }) {
  const name = user.displayName.trim() || 'Sin nombre';
  return (
    <li className={USER_ROW}>
      {/* Decorative: the name is written right beside it. */}
      <span aria-hidden="true" className="row-span-3 self-start md:row-span-1 md:self-center">
        <UserAvatar name={user.displayName.trim() || user.email} avatarUrl={user.avatarUrl} />
      </span>
      <span className="flex min-w-0 items-center gap-2">
        <span className="truncate font-semibold" title={name}>
          {name}
        </span>
        {user.role === 'owner' && (
          <span className="flex-none rounded-full bg-panel px-2 py-0.5 text-[12px] font-semibold text-oak">Dueño</span>
        )}
      </span>
      <span className="truncate text-[14px] text-muted" title={user.email}>
        {user.email}
      </span>
      <span className="col-start-2 flex flex-wrap gap-x-3 text-[13px] text-muted md:contents">
        <span className="tabular-nums md:text-[14px] empty:hidden md:empty:block">
          {user.galleryPosts > 0 && (user.galleryPosts === 1 ? '1 foto' : `${user.galleryPosts} fotos`)}
        </span>
        <span className="md:text-[14px]">{memberSince(user.createdAt)}</span>
      </span>
    </li>
  );
}
