import type { StoreSettings } from '@cva/shared';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminSettingsView } from './admin-settings-view';

const mockUseAuth = vi.fn();
const mockUseApiData = vi.fn();

vi.mock('@/shared/auth/auth-context', () => ({
  useAuth: () => mockUseAuth(),
  useApiData: (path: string | null) => mockUseApiData(path),
}));

const initialSettings: StoreSettings = {
  storeName: 'CVA Muebles',
  tagline: 'Carpintería · Corrientes',
  whatsappNumber: '5493794123456',
  whatsappMessage: 'Hola, me interesa {producto} ({link}). ¿Está disponible?',
  address: 'Av. 3 de Abril 1200',
  city: 'Corrientes Capital',
  hours: 'Lunes a sábado de 9 a 13',
  mapEmbedUrl: '',
  mapLink: '',
  aboutTitle: 'Madera trabajada con tiempo',
  aboutText: 'Historia del taller.',
};

const SAVE = { name: 'Guardar cambios' };

function setup({ patch = vi.fn(), post = vi.fn() } = {}) {
  const response = { data: initialSettings, error: null, loading: false, reload: vi.fn(), setData: vi.fn() };
  mockUseAuth.mockReturnValue({ api: { patch, post } });
  mockUseApiData.mockReturnValue(response);
  render(<AdminSettingsView />);
  return { user: userEvent.setup(), patch, post };
}

describe('AdminSettingsView', () => {
  beforeEach(() => {
    mockUseAuth.mockReset();
    mockUseApiData.mockReset();
  });

  it('renders pre-filled fields and a sample of the message, without a save bar', () => {
    setup();

    expect(mockUseApiData).toHaveBeenCalledWith('/settings/public');
    expect(screen.getByLabelText('Nombre')).toHaveValue('CVA Muebles');
    expect(screen.getByLabelText('Número')).toHaveValue('5493794123456');
    expect(screen.getByLabelText('Ciudad')).toHaveValue('Corrientes Capital');
    expect(screen.getByRole('figure', { name: 'Así llega el mensaje' })).toHaveTextContent(
      'Hola, me interesa Sillón Algarrobo (https://…/sillon-algarrobo). ¿Está disponible?',
    );
    expect(screen.queryByRole('button', SAVE)).not.toBeInTheDocument();
  });

  it('patches /admin/settings with validated data and confirms the save', async () => {
    const updated: StoreSettings = { ...initialSettings, storeName: 'CVA Taller' };
    const { user, patch } = setup({ patch: vi.fn().mockResolvedValue(updated) });

    await user.clear(screen.getByLabelText('Nombre'));
    await user.type(screen.getByLabelText('Nombre'), 'CVA Taller');
    expect(screen.getByRole('figure', { name: 'Así se ve el encabezado' })).toHaveTextContent('CVA Taller');
    await user.click(screen.getByRole('button', SAVE));

    await waitFor(() => expect(patch).toHaveBeenCalledWith('/admin/settings', updated));
    expect(await screen.findByText('Cambios guardados.')).toBeInTheDocument();
    expect(screen.queryByRole('button', SAVE)).not.toBeInTheDocument();
  });

  it('hides the save bar again when a change is undone', async () => {
    const { user } = setup();

    await user.type(screen.getByLabelText('Ciudad'), '!');
    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Ciudad'), '{Backspace}');

    expect(screen.queryByText('Cambios sin guardar')).not.toBeInTheDocument();
  });

  it('cleans a pasted phone number', async () => {
    const { user } = setup();

    await user.clear(screen.getByLabelText('Número'));
    await user.click(screen.getByLabelText('Número'));
    await user.paste('+54 9 379 412-3456');

    expect(screen.getByLabelText('Número')).toHaveValue('5493794123456');
  });

  it('shows an inline error for a bad link, focuses it and sends nothing', async () => {
    const { user, patch } = setup();
    const link = screen.getByLabelText('Link de “Cómo llegar”');

    await user.type(link, 'maps.google.com');
    await user.click(screen.getByRole('button', SAVE));

    expect(link).toHaveAttribute('aria-invalid', 'true');
    expect(link).toHaveAccessibleDescription('Pegá un link que empiece con https://');
    expect(link).toHaveFocus();
    expect(patch).not.toHaveBeenCalled();
  });

  it('extracts the address of a pasted map snippet and shows it', async () => {
    const { user } = setup();

    await user.click(screen.getByLabelText('Mapa'));
    await user.paste('<iframe src="https://www.google.com/maps/embed?pb=1&amp;hl=es" width="600"></iframe>');

    expect(screen.getByLabelText('Mapa')).toHaveValue('https://www.google.com/maps/embed?pb=1&hl=es');
    expect(screen.getByTitle('Muestra del mapa')).toHaveAttribute(
      'src',
      'https://www.google.com/maps/embed?pb=1&hl=es',
    );
  });

  it('inserts a placeholder at the cursor and returns focus to the message', async () => {
    const { user } = setup();
    const message = screen.getByLabelText<HTMLTextAreaElement>('Mensaje que sale escrito');

    await user.clear(message);
    await user.type(message, 'Quiero  ya');
    message.setSelectionRange(7, 7);
    await user.click(screen.getByRole('button', { name: 'Nombre del mueble' }));

    expect(message).toHaveValue('Quiero {producto} ya');
    expect(message).toHaveFocus();
    expect(message.selectionStart).toBe('Quiero {producto}'.length);
  });

  it('keeps what the owner typed while the save was in flight', async () => {
    let respond: (value: StoreSettings) => void = () => {};
    const patch = vi.fn(() => new Promise<StoreSettings>((resolve) => (respond = resolve)));
    const { user } = setup({ patch });

    await user.type(screen.getByLabelText('Ciudad'), ' Sur');
    await user.click(screen.getByRole('button', SAVE));
    await user.type(screen.getByLabelText('Nombre'), ' Taller');
    await act(async () => respond({ ...initialSettings, city: 'Corrientes Capital Sur' }));

    expect(screen.getByLabelText('Nombre')).toHaveValue('CVA Muebles Taller');
    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    expect(screen.queryByText('Cambios guardados.')).not.toBeInTheDocument();
  });

  it('runs one backup per click burst and explains when backups are off', async () => {
    let respond: (value: { file: null }) => void = () => {};
    const post = vi.fn(() => new Promise<{ file: null }>((resolve) => (respond = resolve)));
    const { user } = setup({ post });

    await user.dblClick(screen.getByRole('button', { name: 'Hacer una copia ahora' }));
    await act(async () => respond({ file: null }));

    expect(post).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Las copias todavía no están activadas.')).toBeInTheDocument();
  });
});
