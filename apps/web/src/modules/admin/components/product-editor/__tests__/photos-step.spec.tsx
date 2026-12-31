import type { ImageDto, ProductAdminDto } from '@cva/shared';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockApi } from '@/test/mocks';
import { PhotosStep } from '../photos-step';

const api = createMockApi();

vi.mock('@/shared/auth/auth-context', () => ({ useAuth: () => ({ api }) }));

const image = (id: string) => ({ id, url: `/${id}.jpg` }) as ImageDto;
const photo = new File(['a'], 'a.jpg', { type: 'image/jpeg' });
const onNext = vi.fn();

function Harness({ failedPhotos = 0 }: { failedPhotos?: number }) {
  const [product, setProduct] = useState(
    () => ({ id: 'prod-1', images: [image('a'), image('b')], modelAdmin: null }) as unknown as ProductAdminDto,
  );
  return <PhotosStep product={product} failedPhotos={failedPhotos} onChange={setProduct} onNext={onNext} />;
}

const sources = () => screen.getAllByRole('img').map((img) => img.getAttribute('src'));

describe('PhotosStep', () => {
  beforeEach(() => {
    onNext.mockReset();
    vi.mocked(api.upload).mockReset().mockResolvedValue('key');
    vi.mocked(api.post).mockReset().mockResolvedValue(image('c'));
    vi.mocked(api.put)
      .mockReset()
      .mockResolvedValue([image('b'), image('a')]);
    vi.mocked(api.del).mockReset().mockResolvedValue(undefined);
  });

  it('agrega la foto subida al final de la grilla', async () => {
    render(<Harness />);

    await userEvent.upload(screen.getByLabelText('Elegir fotos'), photo);

    expect(await screen.findByRole('img', { name: 'Foto 3' })).toHaveAttribute('src', '/c.jpg');
    expect(api.post).toHaveBeenCalledWith('/admin/products/prod-1/images', { key: 'key' });
  });

  it('muestra las fotos en el orden que confirma el servidor', async () => {
    render(<Harness />);

    await userEvent.click(screen.getByRole('button', { name: 'Usar como portada' }));

    expect(api.put).toHaveBeenCalledWith('/admin/products/prod-1/images/order', { ids: ['b', 'a'] });
    expect(sources()).toEqual(['/b.jpg', '/a.jpg']);
  });

  it('borra una foto solo después de confirmar', async () => {
    render(<Harness />);

    await userEvent.click(screen.getByRole('button', { name: 'Borrar foto 1' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(api.del).not.toHaveBeenCalled();
    expect(sources()).toHaveLength(2);

    await userEvent.click(screen.getByRole('button', { name: 'Borrar foto 1' }));
    const dialog = screen.getByRole('dialog', { name: 'Borrar foto' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Borrar' }));

    expect(api.del).toHaveBeenCalledWith('/admin/products/prod-1/images/a');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(sources()).toEqual(['/b.jpg']);
  });

  it('muestra el error cuando una foto no se puede subir', async () => {
    vi.mocked(api.upload).mockRejectedValue(new Error('Se cortó la subida'));
    render(<Harness />);

    await userEvent.upload(screen.getByLabelText('Elegir fotos'), photo);

    expect(await screen.findByRole('alert')).toHaveTextContent('Se cortó la subida');
    expect(screen.getByRole('button', { name: 'Agregar fotos' })).toBeEnabled();
  });

  it('avisa las fotos que fallaron al crear el producto', () => {
    render(<Harness failedPhotos={1} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Una foto no se pudo subir.');
  });

  it('pasa al paso del modelo 3D', async () => {
    render(<Harness />);

    await userEvent.click(screen.getByRole('button', { name: 'Seguir con el modelo 3D' }));

    expect(onNext).toHaveBeenCalledTimes(1);
  });
});
