import type { MeDto } from '@cva/shared';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from '../auth-context';

const { supabaseAuth } = vi.hoisted(() => ({
  supabaseAuth: {
    getSession: vi.fn(),
    onAuthStateChange: vi.fn(),
    signInWithOAuth: vi.fn(),
    signOut: vi.fn(),
  },
}));

vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: supabaseAuth }) }));
vi.mock('@/shared/config/env', () => ({
  AUTH_MODE: 'supabase',
  PUBLIC_API_URL: 'http://api.test',
  SUPABASE_URL: 'http://supabase.test',
  SUPABASE_ANON_KEY: 'anon',
}));

const me = { id: 'u-1', email: 'ana@cva.test', displayName: 'Ana' } as unknown as MeDto;
const fetchMock = vi.fn();
const unsubscribe = vi.fn();
const session = (token: string | null) => ({ data: { session: token ? { access_token: token } : null } });
const storeSessionHint = () => window.localStorage.setItem('sb-project-auth-token', '{}');

function Probe({ redirectTo }: { redirectTo?: string }) {
  const auth = useAuth();
  const [failure, setFailure] = useState('');
  return (
    <div>
      <p>Estado: {auth.status}</p>
      {failure && <p role="alert">{failure}</p>}
      <button
        type="button"
        onClick={() => void auth.signInWithGoogle(redirectTo).catch((e: Error) => setFailure(e.message))}
      >
        Entrar con Google
      </button>
      <button type="button" onClick={() => void auth.signOut()}>
        Salir
      </button>
    </div>
  );
}

const renderProbe = (redirectTo?: string) =>
  render(
    <AuthProvider>
      <Probe redirectTo={redirectTo} />
    </AuthProvider>,
  );

describe('AuthProvider con Supabase', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, '', '/');
    vi.clearAllMocks();
    supabaseAuth.getSession.mockResolvedValue(session(null));
    supabaseAuth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe } } });
    supabaseAuth.signInWithOAuth.mockResolvedValue({ error: null });
    supabaseAuth.signOut.mockResolvedValue({ error: null });
    fetchMock.mockResolvedValue(new Response(JSON.stringify(me)));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sin rastro de sesión queda como invitada sin consultar a Supabase ni a la API', async () => {
    renderProbe();

    expect(await screen.findByText('Estado: guest')).toBeInTheDocument();
    expect(supabaseAuth.getSession).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('con una sesión guardada carga /me usando el token de Supabase', async () => {
    storeSessionHint();
    supabaseAuth.getSession.mockResolvedValue(session('tok-1'));

    renderProbe();

    expect(await screen.findByText('Estado: user')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      'http://api.test/me',
      expect.objectContaining({ headers: { Authorization: 'Bearer tok-1' } }),
    );
  });

  it('al volver de Google con un código consulta la sesión', async () => {
    window.history.replaceState(null, '', '/?code=abc');

    renderProbe();

    expect(await screen.findByText('Estado: guest')).toBeInTheDocument();
    expect(supabaseAuth.getSession).toHaveBeenCalled();
  });

  it('actualiza la sesión cuando Supabase avisa un cambio y deja de escuchar al cerrar', async () => {
    storeSessionHint();
    const view = renderProbe();
    await screen.findByText('Estado: guest');
    await waitFor(() => expect(supabaseAuth.onAuthStateChange).toHaveBeenCalled());

    supabaseAuth.getSession.mockResolvedValue(session('tok-2'));
    const listener = supabaseAuth.onAuthStateChange.mock.calls[0]?.[0] as () => void;
    act(() => listener());

    expect(await screen.findByText('Estado: user')).toBeInTheDocument();
    view.unmount();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('entra con Google y vuelve a la página actual si no se indica otra', async () => {
    renderProbe();

    await userEvent.click(screen.getByRole('button', { name: 'Entrar con Google' }));

    await waitFor(() =>
      expect(supabaseAuth.signInWithOAuth).toHaveBeenCalledWith({
        provider: 'google',
        options: { redirectTo: window.location.href },
      }),
    );
  });

  it('entra con Google hacia la dirección indicada y muestra el fallo', async () => {
    supabaseAuth.signInWithOAuth.mockResolvedValue({ error: new Error('Google no respondió') });
    renderProbe('http://store.test/mi-cuenta');

    await userEvent.click(screen.getByRole('button', { name: 'Entrar con Google' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Google no respondió');
    expect(supabaseAuth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'http://store.test/mi-cuenta' },
    });
  });

  it('al salir cierra la sesión una sola vez cuando Supabase responde bien', async () => {
    storeSessionHint();
    supabaseAuth.getSession.mockResolvedValue(session('tok-1'));
    renderProbe();
    await screen.findByText('Estado: user');

    await userEvent.click(screen.getByRole('button', { name: 'Salir' }));

    expect(await screen.findByText('Estado: guest')).toBeInTheDocument();
    expect(supabaseAuth.signOut).toHaveBeenCalledTimes(1);
  });

  it('si el cierre global falla, cierra la sesión al menos en este dispositivo', async () => {
    storeSessionHint();
    supabaseAuth.getSession.mockResolvedValue(session('tok-1'));
    supabaseAuth.signOut.mockResolvedValueOnce({ error: new Error('network') });
    renderProbe();
    await screen.findByText('Estado: user');

    await userEvent.click(screen.getByRole('button', { name: 'Salir' }));

    expect(await screen.findByText('Estado: guest')).toBeInTheDocument();
    expect(supabaseAuth.signOut).toHaveBeenLastCalledWith({ scope: 'local' });
  });
});
