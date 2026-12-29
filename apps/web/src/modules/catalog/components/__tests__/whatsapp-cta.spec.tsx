import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WhatsAppCta } from '../whatsapp-cta';

let notify: (isIntersecting: boolean) => void;

class Observer {
  constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
    notify = (isIntersecting) => callback([{ isIntersecting }]);
  }
  observe() {}
  disconnect() {}
}

describe('WhatsAppCta', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the bottom bar only while the main button is out of view', () => {
    vi.stubGlobal('IntersectionObserver', Observer);
    const { container } = render(<WhatsAppCta href="https://wa.me/1" price="$ 100" />);
    const bar = container.querySelector('[data-contact-bar]') as HTMLElement;
    expect(bar).not.toBeVisible();
    expect(bar).toHaveClass('lg:hidden');

    act(() => notify(false));
    expect(bar).toBeVisible();
    expect(bar).toHaveTextContent('$ 100');
    expect(screen.getAllByRole('link', { name: 'Consultar por WhatsApp' })).toHaveLength(2);

    act(() => notify(true));
    expect(bar).not.toBeVisible();
  });
});
