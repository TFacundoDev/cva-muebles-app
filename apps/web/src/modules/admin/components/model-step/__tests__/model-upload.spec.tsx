import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ModelUpload } from '../model-upload';

const glb = new File(['glb'], 'mesa.glb', { type: 'model/gltf-binary' });

function setup(props: Partial<Parameters<typeof ModelUpload>[0]> = {}) {
  const onUpload = vi.fn();
  render(<ModelUpload hasExistingModel={false} working={false} progress={null} onUpload={onUpload} {...props} />);
  return { onUpload, input: screen.getByLabelText('Elegir archivo .glb') };
}

const dropZone = () => screen.getByRole('button', { name: /Hasta 100 MB/ });

describe('ModelUpload', () => {
  it('entrega el archivo elegido y permite volver a elegir el mismo', async () => {
    const { onUpload, input } = setup();
    expect(screen.getByRole('heading', { name: 'Cargar el modelo' })).toBeInTheDocument();

    await userEvent.upload(input, glb);
    await userEvent.upload(input, glb);

    expect(onUpload).toHaveBeenCalledTimes(2);
    expect(onUpload).toHaveBeenLastCalledWith(glb);
  });

  it('entrega el archivo soltado sobre la zona de carga', () => {
    const { onUpload } = setup({ hasExistingModel: true });
    expect(screen.getByRole('heading', { name: 'Reemplazar el modelo' })).toBeInTheDocument();

    fireEvent.dragOver(dropZone());
    fireEvent.drop(dropZone(), { dataTransfer: { files: [glb] } });

    expect(onUpload).toHaveBeenCalledWith(glb);
  });

  it('muestra el avance y bloquea la carga mientras sube', () => {
    const { onUpload, input } = setup({ progress: 'Subiendo… 40%' });

    expect(screen.getByRole('button', { name: /Subiendo… 40%/ })).toBeDisabled();
    expect(input).toBeDisabled();
    fireEvent.drop(dropZone(), { dataTransfer: { files: [glb] } });
    expect(onUpload).not.toHaveBeenCalled();
  });

  it('bloquea la carga mientras se procesa el modelo anterior', () => {
    const { input } = setup({ working: true });

    expect(dropZone()).toBeDisabled();
    expect(input).toBeDisabled();
  });
});
