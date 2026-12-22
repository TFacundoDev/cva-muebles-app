import type { StoreSettings } from '@cva/shared';
import { render, screen, waitFor } from '@testing-library/react';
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

describe('AdminSettingsView', () => {
  beforeEach(() => {
    mockUseAuth.mockReset();
    mockUseApiData.mockReset();
  });

  it('renders pre-filled fields and WhatsApp message preview', () => {
    mockUseAuth.mockReturnValue({ api: { patch: vi.fn(), post: vi.fn() } });
    mockUseApiData.mockImplementation((path: string | null) => {
      expect(path).toBe('/settings/public');
      return { data: initialSettings, error: null, loading: false, reload: vi.fn(), setData: vi.fn() };
    });

    render(<AdminSettingsView />);

    expect(screen.getByLabelText('Nombre')).toHaveValue('CVA Muebles');
    expect(screen.getByLabelText('Número')).toHaveValue('5493794123456');
    expect(screen.getByLabelText('Ciudad')).toHaveValue('Corrientes Capital');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Así le llega al local: “Hola, me interesa Sillón Algarrobo (https://…/sillon-algarrobo). ¿Está disponible?”',
    );
  });

  it('patches /admin/settings with validated data and shows saved feedback', async () => {
    const user = userEvent.setup();
    const updated: StoreSettings = { ...initialSettings, storeName: 'CVA Taller' };
    const patch = vi.fn().mockResolvedValue(updated);

    mockUseAuth.mockReturnValue({ api: { patch, post: vi.fn() } });
    mockUseApiData.mockReturnValue({
      data: initialSettings,
      error: null,
      loading: false,
      reload: vi.fn(),
      setData: vi.fn(),
    });

    render(<AdminSettingsView />);

    const nameInput = screen.getByLabelText('Nombre');
    await user.clear(nameInput);
    await user.type(nameInput, 'CVA Taller');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => {
      expect(patch).toHaveBeenCalledWith('/admin/settings', updated);
    });

    const statuses = await screen.findAllByRole('status');
    expect(statuses.some((el) => el.textContent?.includes('Cambios guardados.'))).toBe(true);
  });

  it('shows validation error and does not call api.patch for invalid WhatsApp number', async () => {
    const user = userEvent.setup();
    const patch = vi.fn();

    mockUseAuth.mockReturnValue({ api: { patch, post: vi.fn() } });
    mockUseApiData.mockReturnValue({
      data: initialSettings,
      error: null,
      loading: false,
      reload: vi.fn(),
      setData: vi.fn(),
    });

    render(<AdminSettingsView />);

    const waInput = screen.getByLabelText('Número');
    await user.clear(waInput);
    await user.type(waInput, '+54 9 379');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Solo números, con código de país y sin signos. Ej: 5493794123456',
    );
    expect(patch).not.toHaveBeenCalled();
  });
});
