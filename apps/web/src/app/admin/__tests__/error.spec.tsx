import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import AdminErrorPage from '../error';

describe('AdminErrorPage', () => {
  it('«Reintentar» llama a retry, la prop que manda Next', async () => {
    const retry = vi.fn();
    render(<AdminErrorPage error={new Error('x')} retry={retry} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
