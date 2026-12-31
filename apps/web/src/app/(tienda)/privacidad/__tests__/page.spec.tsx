import { DEFAULT_SETTINGS } from '@cva/shared';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import PrivacyPage from '../page';

vi.mock('@/modules/store/services/store.server', () => ({
  getSettings: async () => ({ ...DEFAULT_SETTINGS, address: 'Calle Falsa 123', whatsappNumber: '5493794000000' }),
}));

describe('PrivacyPage', () => {
  it('usa los datos del local y explica la ley, la autoridad y la baja', async () => {
    const { container } = render(await PrivacyPage());
    const text = container.textContent ?? '';

    expect(screen.getByRole('heading', { level: 1, name: 'Política de privacidad' })).toBeInTheDocument();
    for (const fragment of ['Calle Falsa 123', 'Ley 25.326', 'AAIP', 'Supabase', 'Cloudflare R2', 'WhatsApp']) {
      expect(text).toContain(fragment);
    }
    expect(text).toContain('Eliminar mi cuenta');
    expect(text).toContain('[COMPLETAR: email de contacto]');
  });
});
