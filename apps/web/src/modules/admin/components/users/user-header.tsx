import type { UserAdminDto } from '@cva/shared';
import { Icon } from '@/shared/ui/ui';
import { signUpText, userName } from '../../utils/user-list';
import { PersonAvatar } from '../person-avatar';
import { WoodGrain } from '../shell/wood-grain';
import { CalendarLeaf } from './calendar-leaf';
import { UserChip } from './user-chips';

const BUTTON =
  'inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold transition-colors focus-visible:outline-tint sm:flex-none';

/**
 * Who the user is and since when, with the actions on their account. Owners cannot be deleted.
 *
 * @returns Wood-toned header card.
 */
export function UserHeader({ user, onEdit, onDelete }: { user: UserAdminDto; onEdit(): void; onDelete(): void }) {
  const owner = user.role === 'owner';
  return (
    <header className="relative overflow-hidden rounded-2xl bg-oak p-5 text-white md:p-7">
      <WoodGrain horizontal className="opacity-[0.14]" />
      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <span className="rounded-full ring-4 ring-white/20">
            <PersonAvatar
              email={user.email}
              name={user.displayName}
              avatarUrl={user.avatarUrl}
              owner={owner}
              size="lg"
            />
          </span>
          <div className="flex min-w-0 flex-col items-start gap-1">
            <h1 className="text-[26px] leading-tight [overflow-wrap:anywhere] md:text-[34px]">{userName(user)}</h1>
            <span className="text-[15px] text-white/85 [overflow-wrap:anywhere]">{user.email}</span>
            <UserChip user={user} />
          </div>
        </div>
        <p className="flex items-center gap-3 text-[15px]">
          <CalendarLeaf date={user.createdAt} />
          <span>{signUpText(user)}</span>
        </p>
      </div>
      <div className="relative mt-5 flex flex-wrap gap-2.5 border-t border-white/20 pt-5">
        <button type="button" onClick={onEdit} className={`${BUTTON} bg-bg text-ink hover:bg-white`}>
          <Icon name="edit" size={18} /> Editar
        </button>
        {!owner && (
          <button
            type="button"
            onClick={onDelete}
            className={`${BUTTON} border border-white/40 text-white hover:bg-white/10`}
          >
            <Icon name="trash" size={18} /> Borrar
          </button>
        )}
      </div>
    </header>
  );
}
