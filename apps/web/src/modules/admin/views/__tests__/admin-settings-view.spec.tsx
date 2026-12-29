import type { StoreSettings } from '@cva/shared';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth as mockUseAuth, useApiData as mockUseApiData } from '@/test/auth-context.mock';
import { AdminSettingsView } from '../admin-settings-view';

vi.mock('@/shared/auth/auth-context', async () => (await import('@/test/auth-context.mock')).authContextMock);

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

function setup({ patch = vi.fn(), post = vi.fn(), upload = vi.fn() } = {}) {
  const response = { data: initialSettings, error: null, loading: false, reload: vi.fn(), setData: vi.fn() };
  mockUseAuth.mockReturnValue({ api: { patch, post, upload } });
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
      'Hola, me interesa Cama con cajones (https://…/cama-con-cajones). ¿Está disponible?',
    );
    expect(screen.queryByRole('button', SAVE)).not.toBeInTheDocument();
  });

  it('points out a missing number, and a missing map until there is an address or a link', async () => {
    const { user } = setup();
    expect(screen.queryByText('Sin mapa')).not.toBeInTheDocument();
    expect(screen.queryByText('Sin número')).not.toBeInTheDocument();

    await user.clear(screen.getByLabelText('Número'));
    await user.clear(screen.getByLabelText('Dirección'));
    expect(screen.getByText('Sin mapa')).toBeInTheDocument();
    await user.click(screen.getByLabelText('Mapa'));
    await user.paste('https://www.google.com/maps/embed?pb=1');

    expect(screen.getByText('Sin número')).toBeInTheDocument();
    expect(screen.queryByText('Sin mapa')).not.toBeInTheDocument();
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
    // The map waits for the owner to stop typing before it reloads.
    await waitFor(
      () =>
        expect(screen.getByTitle('Muestra del mapa')).toHaveAttribute(
          'src',
          'https://www.google.com/maps/embed?pb=1&hl=es',
        ),
      { timeout: 3000 },
    );
  });

  it('shows the map of the address and enlarges it', async () => {
    const { user } = setup();
    const src = screen.getByTitle('Muestra del mapa').getAttribute('src');
    expect(src).toContain(encodeURIComponent('Av. 3 de Abril 1200, Corrientes Capital, Argentina'));

    await user.click(screen.getByRole('button', { name: 'Agrandar mapa' }));
    const dialog = screen.getByRole('dialog', { name: 'Av. 3 de Abril 1200, Corrientes Capital' });
    expect(within(dialog).getByTitle('Mapa grande')).toHaveAttribute('src', src);
    expect(within(dialog).getByRole('link', { name: 'Abrir en Google Maps' })).toHaveAttribute('target', '_blank');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Agrandar mapa' })).toHaveFocus();
  });

  it('uploads a logo right away, without the save bar', async () => {
    const upload = vi.fn().mockResolvedValue('logo/key.png');
    const post = vi.fn().mockResolvedValue({ ...initialSettings, logoUrl: '/logo.png' });
    const { user } = setup({ post, upload });

    await user.upload(screen.getByLabelText('Imagen del logo'), new File(['x'], 'logo.png', { type: 'image/png' }));

    expect(await screen.findByRole('button', { name: 'Cambiar logo' })).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/admin/settings/logo', { key: 'logo/key.png' });
    expect(screen.getByRole('button', { name: 'Quitar' })).toBeInTheDocument();
    expect(screen.queryByRole('button', SAVE)).not.toBeInTheDocument();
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
