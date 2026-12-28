'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { Icon, Notice, Spinner } from '@/shared/ui/ui';
import { UserFavorites, UserPhotos } from '../components/users/user-collections';
import { UserDialog } from '../components/users/user-dialog';
import { UserHeader } from '../components/users/user-header';
import { useAdminUser } from '../hooks/use-admin-user';
import { userName } from '../utils/user-list';

/**
 * One user: details, sign-up date, photos, and favorites, with edit and delete.
 *
 * @returns User page.
 */
export function AdminUserView() {
  const { id } = useParams<{ id: string }>();
  const { user, loading, error, save, remove, deleting, deleteError } = useAdminUser(id);
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  const close = () => setDialog(null);

  return (
    <>
      <Link href="/admin/usuarios" className="-mb-3 flex min-h-11 items-center gap-1 self-start text-[14px] text-acc">
        <Icon name="left" size={16} /> Usuarios
      </Link>
      {error && <Notice kind="error">{error}</Notice>}
      {deleteError && <Notice kind="error">{deleteError}</Notice>}
      {loading && !user && <Spinner label="Cargando usuario…" />}

      {user && (
        <>
          <UserHeader user={user} onEdit={() => setDialog('edit')} onDelete={() => setDialog('delete')} />
          {user.pending ? (
            <Notice>Cuando entre con Google usando ese email, su cuenta ya va a estar lista.</Notice>
          ) : (
            <div className="grid gap-5 xl:grid-cols-2">
              <UserPhotos photos={user.photos} total={user.galleryPosts} />
              <UserFavorites products={user.favorites} />
            </div>
          )}

          {dialog === 'edit' && <UserDialog user={user} onSubmit={save} onClose={close} />}
          <ConfirmDialog
            open={dialog === 'delete'}
            title={`Borrar a ${userName(user)}`}
            message={
              user.pending
                ? 'Se quita de la lista.'
                : 'Se borran su cuenta, sus fotos y sus favoritos. No se puede deshacer. Si vuelve a entrar con Google, empieza de cero.'
            }
            confirmLabel="Borrar"
            destructive
            busy={deleting}
            onConfirm={async () => {
              if (!(await remove())) close();
            }}
            onCancel={close}
          />
        </>
      )}
    </>
  );
}
