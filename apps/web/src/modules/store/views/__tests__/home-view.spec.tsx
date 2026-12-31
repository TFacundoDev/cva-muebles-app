import { type CategoryDto, DEFAULT_SETTINGS, type GalleryPostDto, type StoreSettings } from '@cva/shared';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { makeAdminProduct } from '@/test/builders';
import { HomeView } from '../home-view';

vi.mock('next/link', () => import('@/test/next-link.mock'));
vi.mock('@/modules/store/components/home-sections', () => ({
  HomeHero: () => null,
  HomeHighlights: () => null,
}));

const categories = ['living', 'comedor', 'oficina', 'jardin'].map((slug) => ({
  id: slug,
  slug,
  name: `Ambiente ${slug}`,
})) as unknown as CategoryDto[];

const post = {
  id: 'g1',
  imageUrl: '/p.jpg',
  caption: 'En el living',
  authorName: 'Lucía',
  authorAvatarUrl: null,
  product: null,
} as unknown as GalleryPostDto;

function setup({
  settings = {} as Partial<StoreSettings>,
  products = [makeAdminProduct('a')],
  galleryPosts = [] as GalleryPostDto[],
  shownCategories = categories,
  catalogTotal = undefined as number | undefined,
} = {}) {
  render(
    <HomeView
      settings={{ ...DEFAULT_SETTINGS, ...settings }}
      categories={shownCategories}
      products={products}
      galleryPosts={galleryPosts}
      catalogTotal={catalogTotal}
    />,
  );
}

describe('HomeView', () => {
  it('enlaza las tres primeras categorías con su cantidad de muebles', () => {
    setup();

    const living = screen.getByRole('link', { name: /Ambiente living/ });
    expect(living).toHaveAttribute('href', '/muebles/living');
    expect(living).toHaveTextContent('1 mueble');
    expect(screen.getByRole('link', { name: /Ambiente comedor/ })).toHaveTextContent('0 muebles');
    expect(screen.queryByRole('link', { name: /Ambiente jardin/ })).not.toBeInTheDocument();
  });

  it('no muestra cantidades cuando no llegó el catálogo completo', () => {
    setup({ catalogTotal: 40 });

    expect(screen.getByRole('link', { name: /Ambiente living/ })).not.toHaveTextContent(/mueble/);
  });

  it('oculta categorías, galería y sobre nosotros cuando no hay contenido', () => {
    setup({ shownCategories: [] });

    expect(screen.queryByRole('heading', { name: 'Elegí por ambiente' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Así quedaron en sus casas' })).not.toBeInTheDocument();
    expect(screen.queryByText('Sobre nosotros')).not.toBeInTheDocument();
  });

  it('muestra las fotos de clientes con enlace a la galería', () => {
    setup({ galleryPosts: [post] });

    expect(screen.getByRole('img', { name: 'En el living' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver toda la galería' })).toHaveAttribute('href', '/galeria');
  });

  it('cuenta la historia del taller en párrafos', () => {
    setup({ settings: { aboutTitle: '', aboutText: 'Empezamos en 1990.\n\nHoy seguimos.' } });

    expect(screen.getByRole('heading', { name: 'El taller' })).toBeInTheDocument();
    expect(screen.getByText('Empezamos en 1990.')).toBeInTheDocument();
    expect(screen.getByText('Hoy seguimos.')).toBeInTheDocument();
  });

  it('muestra dirección, horario, WhatsApp y mapa del local', () => {
    setup({
      settings: { address: 'Junín 100', city: 'Corrientes', hours: 'Lunes a viernes', whatsappNumber: '5493794' },
    });

    expect(screen.getByText('Junín 100, Corrientes')).toBeInTheDocument();
    expect(screen.getByText('Lunes a viernes')).toBeInTheDocument();
    expect(screen.getByText('WhatsApp +5493794')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cómo llegar' })).toHaveAttribute(
      'href',
      expect.stringContaining('google.com/maps/search'),
    );
    expect(screen.getByRole('link', { name: 'Escribinos por WhatsApp' })).toHaveAttribute(
      'href',
      expect.stringContaining('5493794'),
    );
    expect(screen.getByTitle('Mapa con la ubicación del local')).toBeInTheDocument();
  });

  it('sin dirección ni número no ofrece mapa, indicaciones ni WhatsApp', () => {
    setup({ settings: { city: '' } });

    expect(screen.getByText('Corrientes, Argentina')).toBeInTheDocument();
    expect(screen.queryByTitle('Mapa con la ubicación del local')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Cómo llegar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /WhatsApp/ })).not.toBeInTheDocument();
  });
});
