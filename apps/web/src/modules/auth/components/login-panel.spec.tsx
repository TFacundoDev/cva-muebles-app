import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginPanel } from './login-panel';

const mockUseAuth = vi.fn();

vi.mock('@/shared/auth/auth-context', () => ({
  useAuth: () => mockUseAuth(),
}));

function makeAuth(overrides: Record<string, unknown> = {}) {
  return {
    status: 'guest',
    me: null,
    error: null,
    mode: 'dev',
    api: {},
    signInWithGoogle: vi.fn().mockResolvedValue(undefined),
    signInDev: vi.fn().mockResolvedValue(undefined),
    signOut: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('LoginPanel', () => {
  beforeEach(() => {
    mockUseAuth.mockReset();
  });

  it('renders dev login form when mode is dev and toggles owner hint from info button', async () => {
    const user = userEvent.setup();
    mockUseAuth.mockReturnValue(makeAuth({ mode: 'dev' }));

    render(<LoginPanel ownerHint />);

    expect(screen.getByLabelText('Email')).toHaveValue('dueno@cva.test');
    expect(screen.getByLabelText('Nombre')).toHaveValue('Dueño de prueba');
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Continuar con Google' })).not.toBeInTheDocument();

    const infoButton = screen.getByRole('button', { name: 'Aviso de modo desarrollo' });
    expect(infoButton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(/OWNER_EMAILS/)).not.toBeInTheDocument();

    await user.click(infoButton);
    expect(infoButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/OWNER_EMAILS/)).toBeInTheDocument();

    await user.click(infoButton);
    expect(infoButton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(/OWNER_EMAILS/)).not.toBeInTheDocument();
  });

  it('renders Google sign-in button when mode is supabase', () => {
    mockUseAuth.mockReturnValue(makeAuth({ mode: 'supabase' }));

    render(<LoginPanel />);

    expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Nombre')).not.toBeInTheDocument();
  });

  it('calls signInDev with the entered email and name on submit', async () => {
    const user = userEvent.setup();
    const signInDev = vi.fn().mockResolvedValue(undefined);
    mockUseAuth.mockReturnValue(makeAuth({ mode: 'dev', signInDev }));

    render(<LoginPanel />);

    const emailInput = screen.getByLabelText('Email');
    const nameInput = screen.getByLabelText('Nombre');
    await user.clear(emailInput);
    await user.type(emailInput, 'ana@example.com');
    await user.clear(nameInput);
    await user.type(nameInput, 'Ana Gómez');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() => {
      expect(signInDev).toHaveBeenCalledWith('ana@example.com', 'Ana Gómez');
    });
  });

  it('calls signInWithGoogle when clicking the Google button', async () => {
    const user = userEvent.setup();
    const signInWithGoogle = vi.fn().mockResolvedValue(undefined);
    mockUseAuth.mockReturnValue(makeAuth({ mode: 'supabase', signInWithGoogle }));

    render(<LoginPanel />);

    await user.click(screen.getByRole('button', { name: 'Continuar con Google' }));

    await waitFor(() => {
      expect(signInWithGoogle).toHaveBeenCalledTimes(1);
    });
  });

  it('displays an error Notice when login rejects', async () => {
    const user = userEvent.setup();
    const signInDev = vi.fn().mockRejectedValue(new Error('Credenciales inválidas'));
    mockUseAuth.mockReturnValue(makeAuth({ mode: 'dev', signInDev }));

    render(<LoginPanel />);

    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Credenciales inválidas');
  });

  it('displays auth context error when present', () => {
    mockUseAuth.mockReturnValue(makeAuth({ mode: 'supabase', error: 'Error de sesión' }));

    render(<LoginPanel />);

    expect(screen.getByRole('alert')).toHaveTextContent('Error de sesión');
  });
});
