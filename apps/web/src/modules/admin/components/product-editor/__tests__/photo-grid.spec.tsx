import type { ImageDto } from '@cva/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PhotoGrid } from '../photo-grid';

const images = [1, 2, 3].map((n) => ({ id: `i${n}`, url: `/foto-${n}.jpg` })) as ImageDto[];
const jpg = new File(['a'], 'a.jpg', { type: 'image/jpeg' });
const png = new File(['b'], 'b.png', { type: 'image/png' });
const pdf = new File(['c'], 'c.pdf', { type: 'application/pdf' });

function setup(progress: string | null = null) {
  const handlers = { onAdd: vi.fn(), onMove: vi.fn(), onCover: vi.fn(), onDelete: vi.fn() };
  render(<PhotoGrid images={images} progress={progress} {...handlers} />);
  return handlers;
}

const button = (name: string) => screen.getByRole('button', { name });

describe('PhotoGrid', () => {
  it('marca la primera foto como portada y no deja moverla fuera de los extremos', () => {
    setup();

    expect(screen.getAllByText('Portada')).toHaveLength(1);
    expect(button('Mover antes la foto 1')).toBeDisabled();
    expect(button('Mover después la foto 3')).toBeDisabled();
    expect(screen.getAllByRole('button', { name: 'Usar como portada' })).toHaveLength(2);
  });

  it('pide reordenar, cambiar la portada y borrar la foto elegida', async () => {
    const { onMove, onCover, onDelete } = setup();

    await userEvent.click(button('Mover antes la foto 2'));
    await userEvent.click(button('Mover después la foto 2'));
    await userEvent.click(screen.getAllByRole('button', { name: 'Usar como portada' })[1] as HTMLElement);
    await userEvent.click(button('Borrar foto 3'));

    expect(onMove.mock.calls).toEqual([
      [1, -1],
      [1, 1],
    ]);
    expect(onCover).toHaveBeenCalledWith(2);
    expect(onDelete).toHaveBeenCalledWith(images[2]);
  });

  it('entrega varias fotos elegidas a la vez', async () => {
    const { onAdd } = setup();

    await userEvent.upload(screen.getByLabelText('Elegir fotos'), [jpg, png]);

    expect(onAdd).toHaveBeenCalledWith([jpg, png]);
  });

  it('al soltar archivos solo entrega las imágenes admitidas', () => {
    const { onAdd } = setup();

    fireEvent.dragOver(button('Agregar fotos'));
    fireEvent.drop(button('Agregar fotos'), { dataTransfer: { files: [jpg, pdf, png] } });

    expect(onAdd).toHaveBeenCalledWith([jpg, png]);
  });

  it('muestra el avance y no admite más fotos mientras sube', () => {
    const { onAdd } = setup('Subiendo foto 1 de 2…');
    const tile = button('Subiendo foto 1 de 2…');

    expect(tile).toBeDisabled();
    fireEvent.drop(tile, { dataTransfer: { files: [jpg] } });
    expect(onAdd).not.toHaveBeenCalled();
  });
});
