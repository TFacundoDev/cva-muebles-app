import type { ModelAdminDto, ProductAdminDto } from '@cva/shared';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockApi } from '@/test/mocks';
import { ModelStep } from '../../model-step';

const api = createMockApi();

vi.mock('@/shared/auth/auth-context', () => ({ useAuth: () => ({ api }) }));
vi.mock('../model-preview', () => ({ ModelPreview: () => <p>Vista del modelo</p> }));

const model = (overrides: Partial<ModelAdminDto>) =>
  ({ status: 'ready', glbUrl: 'https://cdn/m.glb', warning: null, error: null, ...overrides }) as ModelAdminDto;

function setup(modelAdmin: ModelAdminDto | null, dimensions: number | null = 80) {
  const product = {
    id: 'prod-1',
    name: 'Mesa',
    widthCm: dimensions,
    depthCm: dimensions,
    heightCm: dimensions,
    modelAdmin,
  } as ProductAdminDto;
  const onChange = vi.fn().mockResolvedValue(undefined);
  const onNext = vi.fn();
  render(<ModelStep product={product} onChange={onChange} onNext={onNext} />);
  return { onChange, onNext };
}

describe('ModelStep', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockReset();
    vi.mocked(api.del).mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('avisa que faltan medidas y deja seguir a publicar sin modelo', async () => {
    const { onNext } = setup(null, null);

    expect(screen.getByText(/no tiene las tres medidas cargadas/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Quitar el modelo' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Seguir a publicar' }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('muestra el progreso del procesamiento y luego el error que devuelve el servidor', async () => {
    vi.useFakeTimers();
    vi.mocked(api.get).mockResolvedValue(model({ status: 'error', error: 'El archivo no tiene mallas.' }));
    const { onChange } = setup(model({ status: 'processing' }));

    expect(screen.getByRole('heading', { name: 'Procesando el modelo…' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Quitar el modelo' })).not.toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(2000));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'El archivo no tiene mallas. Sigue publicado el modelo anterior.',
    );
    expect(screen.getByRole('heading', { name: 'El último modelo falló' })).toBeInTheDocument();
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('muestra la advertencia de un modelo publicado en lugar del mensaje de éxito', () => {
    setup(model({ warning: 'El modelo es muy pesado.' }));

    expect(screen.getByText('El modelo es muy pesado.')).toBeInTheDocument();
    expect(screen.queryByText(/se puede probar en realidad aumentada/)).not.toBeInTheDocument();
  });

  it('quita el modelo solo después de confirmar', async () => {
    const { onChange } = setup(model({}));

    await userEvent.click(screen.getByRole('button', { name: 'Quitar el modelo' }));
    expect(api.del).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog', { name: 'Quitar modelo 3D' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Quitar' }));

    expect(api.del).toHaveBeenCalledWith('/admin/products/prod-1/model');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cargar el modelo' })).toBeInTheDocument();
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
