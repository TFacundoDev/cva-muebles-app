import type { MeDto } from '@cva/shared';
import { render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth, useOptionalAuth } from '../auth-context';

vi.mock('@/shared/config/env', () => ({
  AUTH_MODE: 'dev',
  PUBLIC_API_URL: 'http://api.test',
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
}));

const TOKEN_KEY = 'cva.dev.token';
const me = { id: 'u-1', email: 'ana@cva.test', displayName: 'Ana' } as unknown as MeDto;
const fetchMock = vi.fn();

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

function Probe() {
  const auth = useAuth();
  const [done, setDone] = useState(0);
  return (
    <div>
      <p>Estado: {auth.status}</p>
      <p>Persona: {auth.me?.displayName ?? 'nadie'}</p>
      {auth.error && <p role="alert">{auth.error}</p>}
      <p>Refrescos: {done}</p>
      <button type="button" onClick={() => void auth.signInDev('  ana@cva.test ', ' Añá ')}>
        Entrar
      </button>
      <button type="button" onClick={() => void auth.signOut()}>
        Salir
      </button>
      <button type="button" onClick={() => void auth.refreshMe().then(() => setDone((n) => n + 1))}>
        Refrescar
      </button>
    </div>
  );
}

const renderProbe = () =>
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );

describe('AuthProvider en modo desarrollo', () => {
  beforeEach(() => {
    window.localStorage.clear();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('muestra a la persona como invitada cuando no hay token y no consulta la API', async () => {
    renderProbe();

    expect(await screen.findByText('Estado: guest')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('al ingresar guarda el token, carga /me y pasa a usuaria', async () => {
    fetchMock.mockResolvedValue(reply(200, me));
    renderProbe();
    await screen.findByText('Estado: guest');

    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText('Estado: user')).toBeInTheDocument();
    expect(screen.getByText('Persona: Ana')).toBeInTheDocument();
    const token = window.localStorage.getItem(TOKEN_KEY) ?? '';
    const encoded = token
      .replace(/^dev\./, '')
      .replaceAll('-', '+')
      .replaceAll('_', '/');
    const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
    expect(JSON.parse(new TextDecoder().decode(bytes))).toEqual({ email: 'ana@cva.test', name: 'Añá' });
    expect(fetchMock).toHaveBeenCalledWith(
      'http://api.test/me',
      expect.objectContaining({ headers: { Authorization: `Bearer ${token}` } }),
    );
  });

  it('restaura la sesión guardada al abrir la página', async () => {
    window.localStorage.setItem(TOKEN_KEY, 'dev.abc');
    fetchMock.mockResolvedValue(reply(200, me));

    renderProbe();

    expect(await screen.findByText('Estado: user')).toBeInTheDocument();
    expect(screen.getByText('Persona: Ana')).toBeInTheDocument();
  });

  it('con la sesión vencida queda como invitada sin mostrar un error', async () => {
    window.localStorage.setItem(TOKEN_KEY, 'dev.old');
    fetchMock.mockResolvedValue(reply(401, { message: 'Sesión vencida' }));

    renderProbe();

    expect(await screen.findByText('Estado: guest')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('con la API caída muestra el error, conserva el token y permite reintentar', async () => {
    window.localStorage.setItem(TOKEN_KEY, 'dev.abc');
    fetchMock.mockRejectedValueOnce(new TypeError('offline')).mockResolvedValue(reply(200, me));

    renderProbe();

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar con el servidor');
    expect(screen.getByText('Estado: guest')).toBeInTheDocument();
    expect(window.localStorage.getItem(TOKEN_KEY)).toBe('dev.abc');

    await userEvent.click(screen.getByRole('button', { name: 'Refrescar' }));

    expect(await screen.findByText('Estado: user')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('al salir borra el token y olvida a la persona', async () => {
    window.localStorage.setItem(TOKEN_KEY, 'dev.abc');
    fetchMock.mockResolvedValue(reply(200, me));
    renderProbe();
    await screen.findByText('Estado: user');

    await userEvent.click(screen.getByRole('button', { name: 'Salir' }));

    expect(await screen.findByText('Estado: guest')).toBeInTheDocument();
    expect(screen.getByText('Persona: nadie')).toBeInTheDocument();
    expect(window.localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('refreshMe vuelve a pedir los datos y muestra los nuevos', async () => {
    window.localStorage.setItem(TOKEN_KEY, 'dev.abc');
    fetchMock
      .mockResolvedValueOnce(reply(200, me))
      .mockResolvedValueOnce(reply(200, { ...me, displayName: 'Ana María' }));
    renderProbe();
    await screen.findByText('Persona: Ana');

    await userEvent.click(screen.getByRole('button', { name: 'Refrescar' }));

    expect(await screen.findByText('Persona: Ana María')).toBeInTheDocument();
    expect(screen.getByText('Refrescos: 1')).toBeInTheDocument();
  });
});

describe('hooks de sesión fuera del proveedor', () => {
  it('useAuth avisa que falta el proveedor', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => renderHook(() => useAuth())).toThrow('useAuth se usa dentro de <AuthProvider>');
    vi.restoreAllMocks();
  });

  it('useOptionalAuth devuelve null', () => {
    const { result } = renderHook(() => useOptionalAuth());

    expect(result.current).toBeNull();
  });
});
