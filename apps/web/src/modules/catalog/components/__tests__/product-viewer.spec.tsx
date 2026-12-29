import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ProductStage, ViewerProvider } from '../product-viewer';

const images = [1, 2, 3].map((n) => ({ id: `i${n}`, url: `/foto-${n}.jpg` }));

function setup() {
  render(
    <ViewerProvider model={null}>
      <ProductStage name="Mesa" images={images as never} />
    </ViewerProvider>,
  );
  const track = screen.getByTestId('photo-track');
  Object.defineProperty(track, 'clientWidth', { value: 320 });
  return track;
}

describe('ProductStage photos', () => {
  it('updates the count and the thumbnails when swiping', () => {
    const track = setup();
    expect(screen.getByText('Foto 1 de 3')).toBeInTheDocument();

    fireEvent.scroll(track, { target: { scrollLeft: 640 } });

    expect(screen.getByText('Foto 3 de 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver foto 3' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('moves the track when a thumbnail is chosen', async () => {
    const track = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Ver foto 2' }));

    expect(track.scrollLeft).toBe(320);
    expect(screen.getByText('Foto 2 de 3')).toBeInTheDocument();
  });
});
