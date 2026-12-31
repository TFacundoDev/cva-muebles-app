import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { useUnsavedWarning } from '../use-unsaved-warning';

const navigate = vi.fn();
const signOut = vi.fn();

function Editor({ dirty }: { dirty: boolean }) {
  const leave = useUnsavedWarning(dirty);
  return (
    <>
      <a
        href="/admin/productos"
        onClick={(event) => {
          event.preventDefault();
          navigate();
        }}
      >
        Productos
      </a>
      <button type="button" data-leaves-page onClick={signOut}>
        Salir
      </button>
      <ConfirmDialog
        open={leave.open}
        title="Tenés cambios sin guardar"
        message=""
        confirmLabel="Salir sin guardar"
        cancelLabel="Seguir editando"
        onConfirm={leave.confirm}
        onCancel={leave.cancel}
      />
    </>
  );
}

const link = () => screen.getByRole('link', { name: 'Productos' });

describe('useUnsavedWarning', () => {
  beforeEach(() => vi.clearAllMocks());

  it('holds a link and follows it once confirmed', async () => {
    const user = userEvent.setup();
    render(<Editor dirty />);

    await user.click(link());
    expect(navigate).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Salir sin guardar' }));

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('stays on the page when cancelled', async () => {
    const user = userEvent.setup();
    render(<Editor dirty />);

    await user.click(link());
    await user.click(screen.getByRole('button', { name: 'Seguir editando' }));

    expect(navigate).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(link()).toHaveFocus();
  });

  it('holds signing out too', async () => {
    const user = userEvent.setup();
    render(<Editor dirty />);

    await user.click(screen.getByRole('button', { name: 'Salir' }));
    expect(signOut).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Salir sin guardar' }));

    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('ignores modified clicks', () => {
    render(<Editor dirty />);
    fireEvent.click(link(), { ctrlKey: true });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it('does nothing without unsaved changes', () => {
    render(<Editor dirty={false} />);
    fireEvent.click(link());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(navigate).toHaveBeenCalledTimes(1);
  });
});
