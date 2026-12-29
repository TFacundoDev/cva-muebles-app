import { type GalleryMineDto, MAX_IMAGE_BYTES, type MeDto } from '@cva/shared';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useApiData as mockUseApiData, useAuth as mockUseAuth } from '@/test/auth-context.mock';
import { createMockApi, makeAuth } from '@/test/mocks';
import { UploadPhotoForm } from '../upload-photo-form';

vi.mock('next/link', () => import('@/test/next-link.mock'));
vi.mock('@/shared/auth/auth-context', async () => (await import('@/test/auth-context.mock')).authContextMock);

const me = { id: 'u-1', displayName: 'Lucía' } as unknown as MeDto;
const api = createMockApi();
const signOut = vi.fn();
const jpg = new File(['img'], 'living.jpg', { type: 'image/jpeg' });
const products = { items: [{ id: 'prod-1', name: 'Mesa' }] };

function setup(mine: GalleryMineDto[] = []) {
  mockUseApiData.mockImplementation((path: string | null) => ({
    data: path === '/gallery/mine' ? mine : products,
    error: null,
    loading: false,
    reload: vi.fn(),
    setData: vi.fn(),
  }));
  render(<UploadPhotoForm />);
}

const submit = () => screen.getByRole('button', { name: /Enviar para aprobación|Subiendo…/ });
const dropZone = () => screen.getByRole('button', { name: /arrastrala acá|cambiarla/ });

async function fill() {
  await userEvent.selectOptions(screen.getByLabelText('¿Qué mueble es?'), 'prod-1');
  await userEvent.upload(screen.getByLabelText('Elegir foto'), jpg);
  await userEvent.click(screen.getByRole('checkbox'));
}

describe('UploadPhotoForm con sesión', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    vi.mocked(api.upload).mockReset().mockResolvedValue('gallery/1.jpg');
    vi.mocked(api.post).mockReset().mockResolvedValue({});
    signOut.mockReset().mockResolvedValue(undefined);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-preview');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    mockUseAuth.mockReturnValue(makeAuth({ status: 'user', me, api, signOut }));
  });

  it('no deja enviar sin aceptar la publicación', async () => {
    setup();
    await fill();
    expect(submit()).toBeEnabled();

    await userEvent.click(screen.getByRole('checkbox'));

    expect(submit()).toBeDisabled();
  });

  it('muestra la vista previa de una foto arrastrada', () => {
    setup();

    fireEvent.dragOver(dropZone());
    fireEvent.drop(dropZone(), { dataTransfer: { files: [jpg] } });

    expect(screen.getByRole('img', { name: 'Vista previa de tu foto' })).toBeInTheDocument();
    expect(screen.getByText('Tocá para cambiarla')).toBeInTheDocument();
  });

  it('rechaza una foto de más de 10 MB', async () => {
    const heavy = new File(['x'], 'grande.jpg', { type: 'image/jpeg' });
    Object.defineProperty(heavy, 'size', { value: MAX_IMAGE_BYTES + 1 });
    setup();

    await userEvent.upload(screen.getByLabelText('Elegir foto'), heavy);

    expect(screen.getByRole('alert')).toHaveTextContent('La foto pesa más de 10 MB.');
    expect(screen.queryByRole('img', { name: 'Vista previa de tu foto' })).not.toBeInTheDocument();
  });

  it('muestra el avance y bloquea el envío mientras sube', async () => {
    vi.mocked(api.upload).mockImplementation((_path, _file, _extra, onProgress) => {
      onProgress?.(0.5);
      return new Promise(() => {});
    });
    setup();
    await fill();

    await userEvent.click(submit());

    expect(screen.getByText('Subiendo foto… 50%')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Subiendo… 50%' })).toBeDisabled();
  });

  it('muestra el error del servidor y conserva lo cargado para reintentar', async () => {
    vi.mocked(api.post).mockRejectedValue(new Error('No se pudo guardar'));
    setup();
    await fill();

    await userEvent.click(submit());

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo guardar');
    expect(screen.getByRole('img', { name: 'Vista previa de tu foto' })).toBeInTheDocument();
    expect(submit()).toBeEnabled();
  });

  it('después de enviar permite subir otra foto con el formulario limpio', async () => {
    setup();
    await fill();
    await userEvent.click(submit());

    await userEvent.click(await screen.findByRole('button', { name: 'Subir otra foto' }));

    expect(screen.getByRole('checkbox')).not.toBeChecked();
    expect(screen.queryByRole('img', { name: 'Vista previa de tu foto' })).not.toBeInTheDocument();
    expect(submit()).toBeDisabled();
  });

  it('lista las fotos enviadas con su estado y el enlace al mueble', () => {
    const base = { imageUrl: '/p.jpg', caption: '', authorName: 'Lucía' };
    setup([
      {
        ...base,
        id: 'g1',
        status: 'approved',
        caption: 'En el living',
        product: { name: 'Mesa', slug: 'mesa', categorySlug: 'mesas' },
      },
      { ...base, id: 'g2', status: 'pending', product: null },
      { ...base, id: 'g3', status: 'rejected', product: null },
    ] as unknown as GalleryMineDto[]);

    const [approved, pending, rejected] = screen.getAllByRole('listitem');
    expect(within(approved as HTMLElement).getByRole('link', { name: 'Mesa' })).toHaveAttribute(
      'href',
      '/muebles/mesas/mesa',
    );
    expect(approved).toHaveTextContent('En el living');
    expect(approved).toHaveTextContent('Publicada');
    expect(pending).toHaveTextContent('Pendiente');
    expect(rejected).toHaveTextContent('Rechazada');
  });

  it('avisa cuando todavía no se enviaron fotos', () => {
    setup([]);

    expect(screen.getByText('Todavía no enviaste fotos')).toBeInTheDocument();
  });

  it('cierra la sesión desde el formulario', async () => {
    setup();

    await userEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salir' }));

    expect(signOut).toHaveBeenCalledTimes(2);
  });
});
