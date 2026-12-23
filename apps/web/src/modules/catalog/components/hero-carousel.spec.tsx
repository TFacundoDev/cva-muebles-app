import type { ProductSummaryDto } from '@cva/shared';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HeroCarousel } from './hero-carousel';
import { productHref } from './product-card';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const slides: ProductSummaryDto[] = [
  {
    id: 'p-1',
    name: 'Mesa Algarrobo',
    slug: 'mesa-algarrobo',
    category: { id: 'c-1', name: 'Mesas', slug: 'mesas' },
    price: 300000,
    coverUrl: 'https://cdn.example.com/mesa.webp',
    has3d: true,
    woods: ['Algarrobo'],
    featured: true,
    status: 'published',
  },
  {
    id: 'p-2',
    name: 'Sillón Lapacho',
    slug: 'sillon-lapacho',
    category: { id: 'c-2', name: 'Sillones', slug: 'sillones' },
    price: 180000,
    coverUrl: 'https://cdn.example.com/sillon.webp',
    has3d: false,
    woods: ['Lapacho'],
    featured: true,
    status: 'published',
  },
];

function mockMatchMedia(reducedMotion: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)' ? reducedMotion : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe('HeroCarousel', () => {
  beforeEach(() => {
    mockMatchMedia(false);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders the hero heading, active slide and links to productHref', () => {
    render(<HeroCarousel products={slides} />);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Muebles de madera pensados para tu hogar',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('CARPINTERÍA ARTESANAL')).toBeInTheDocument();
    expect(screen.queryByText('Mesa Algarrobo')).not.toBeInTheDocument();
    expect(screen.queryByText('Mesas · Algarrobo')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver ficha' })).toHaveAttribute('href', productHref(slides[0]));
    expect(screen.getByRole('link', { name: 'Ver Mesa Algarrobo' })).toHaveAttribute('href', productHref(slides[0]));
    expect(screen.getByRole('link', { name: /Probar el 3D/ })).toHaveAttribute('href', productHref(slides[0]));
  });

  it('toggles the 3D and AR preview overlays when the product has a 3D model', async () => {
    const user = userEvent.setup();
    render(<HeroCarousel products={slides} />);

    const tab3d = screen.getByRole('tab', { name: '◈ 3D' });
    await user.click(tab3d);
    expect(tab3d).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Vista interactiva 3D')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir visor 3D' })).toHaveAttribute('href', productHref(slides[0]));

    await user.click(screen.getByRole('tab', { name: 'En tu casa AR' }));
    expect(screen.getByText('Probalo en tu casa con AR')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir experiencia AR' })).toHaveAttribute('href', productHref(slides[0]));

    await user.click(screen.getByRole('tab', { name: 'Fotos' }));
    expect(screen.queryByText('Probalo en tu casa con AR')).not.toBeInTheDocument();
  });

  it('advances and goes back using navigation buttons', async () => {
    const user = userEvent.setup();
    render(<HeroCarousel products={slides} tagline="Carpintería" />);

    await user.click(screen.getByRole('button', { name: 'Mueble siguiente' }));
    expect(screen.queryByText('Sillón Lapacho')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver ficha' })).toHaveAttribute('href', productHref(slides[1]));
    expect(screen.getByRole('link', { name: 'Ver Sillón Lapacho' })).toHaveAttribute('href', productHref(slides[1]));
    expect(screen.getByRole('link', { name: /Ver este mueble/ })).toHaveAttribute('href', productHref(slides[1]));

    await user.click(screen.getByRole('button', { name: 'Mueble anterior' }));
    expect(screen.getByRole('link', { name: 'Ver ficha' })).toHaveAttribute('href', productHref(slides[0]));
    expect(screen.getByRole('link', { name: 'Ver Mesa Algarrobo' })).toHaveAttribute('href', productHref(slides[0]));
  });

  it('switches slides using in-frame thumbnail buttons and marks the active thumbnail', async () => {
    const user = userEvent.setup();
    render(<HeroCarousel products={slides} tagline="Carpintería" />);

    const firstThumb = screen.getByRole('button', { name: 'Mostrar Mesa Algarrobo' });
    const secondThumb = screen.getByRole('button', { name: 'Mostrar Sillón Lapacho' });

    expect(firstThumb).toHaveAttribute('aria-current', 'true');
    expect(secondThumb).not.toHaveAttribute('aria-current');
    expect(firstThumb.querySelector('img')).toBeInTheDocument();
    expect(secondThumb.querySelector('img')).toBeInTheDocument();

    await user.click(secondThumb);
    expect(secondThumb).toHaveAttribute('aria-current', 'true');
    expect(firstThumb).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Ver Sillón Lapacho' })).toHaveAttribute('href', productHref(slides[1]));
    expect(screen.getByRole('link', { name: 'Ver ficha' })).toHaveAttribute('href', productHref(slides[1]));
  });

  it('respects prefers-reduced-motion and does not auto-advance', () => {
    vi.useFakeTimers();
    mockMatchMedia(true);

    render(<HeroCarousel products={slides} tagline="Carpintería" />);
    expect(screen.getByRole('link', { name: 'Ver Mesa Algarrobo' })).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(12_000);
    });

    expect(screen.getByRole('link', { name: 'Ver Mesa Algarrobo' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Ver Sillón Lapacho' })).not.toBeInTheDocument();
  });

  it('auto-advances when reduced motion is not preferred', () => {
    vi.useFakeTimers();
    mockMatchMedia(false);

    render(<HeroCarousel products={slides} tagline="Carpintería" />);
    expect(screen.getByRole('link', { name: 'Ver Mesa Algarrobo' })).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(6_000);
    });

    expect(screen.getByRole('link', { name: 'Ver Sillón Lapacho' })).toBeInTheDocument();
  });
});
