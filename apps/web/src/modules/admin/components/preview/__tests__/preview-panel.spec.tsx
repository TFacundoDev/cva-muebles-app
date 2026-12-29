import type { ProductDetailDto } from '@cva/shared';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAdminProduct } from '../../../services/admin.client';
import { PreviewPanel } from '../preview-panel';

const api = {};
vi.mock('@/shared/auth/auth-context', () => ({ useAuth: () => ({ api }) }));
vi.mock('../../../services/admin.client', () => ({ getAdminProduct: vi.fn() }));

const draft = { id: 'prod-1', name: 'Mesa' } as ProductDetailDto;
const frame = () => screen.getByTitle<HTMLIFrameElement>('Vista previa del producto en la tienda');

function fromFrame(data: unknown) {
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', { data, origin: window.location.origin, source: frame().contentWindow }),
    );
  });
}

const panel = <PreviewPanel draft={draft} createdAt="2026-01-01T00:00:00.000Z" onFeature={() => {}} />;

describe('PreviewPanel', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(getAdminProduct)
      .mockReset()
      .mockResolvedValue({ createdAt: '2025-01-01T00:00:00.000Z' } as never);
  });
  afterEach(() => vi.useRealTimers());

  it('shows a loading state until the first scene renders', () => {
    render(panel);
    expect(screen.getByRole('status')).toHaveTextContent('Cargando la vista previa…');

    fromFrame({ type: 'cva-preview:status', scene: 'portada', reason: null });

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('offers to reload the frame when nothing arrives', () => {
    render(panel);
    const first = frame();
    act(() => vi.advanceTimersByTime(20_000));
    expect(screen.getByRole('alert')).toHaveTextContent('La vista previa no responde.');

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(frame()).not.toBe(first);
    expect(screen.getByRole('status')).toHaveTextContent('Cargando la vista previa…');
  });

  it('does not repeat the date lookups for a repeated ready message', async () => {
    render(panel);
    const post = vi.spyOn(frame().contentWindow as Window, 'postMessage');
    const ready = { type: 'cva-preview:ready', catalog: [{ id: 'other', featured: false }] };

    fromFrame(ready);
    await act(async () => {});
    fromFrame({ ...ready, catalog: [...ready.catalog] });
    await act(async () => {});

    expect(getAdminProduct).toHaveBeenCalledTimes(1);
    // A reloaded frame still receives the state.
    expect(post).toHaveBeenCalledTimes(2);
  });
});
