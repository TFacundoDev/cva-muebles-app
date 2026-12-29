import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { drawingRatios, ProductMeasures } from '../product-measures';

describe('ProductMeasures', () => {
  it('draws the box with its labels and an accessible description', () => {
    render(<ProductMeasures widthCm={120} depthCm={60} heightCm={75} />);
    const drawing = screen.getByRole('img', {
      name: 'Medidas: 120 cm de ancho, 60 cm de profundidad y 75 cm de alto',
    });
    for (const text of ['Ancho', '120 cm', 'Prof.', '60 cm', 'Alto', '75 cm']) {
      expect(drawing).toHaveTextContent(text);
    }
  });

  it('follows the real proportions and clamps extreme shapes', () => {
    expect(drawingRatios([200, 100, 150])).toEqual([1, 0.5, 0.75]);
    expect(drawingRatios([300, 2, 90])).toEqual([1, 0.3, 0.3]);
  });

  it('lists the available measures when one is missing', () => {
    render(<ProductMeasures widthCm={120} depthCm={null} heightCm={75} />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('Ancho')).toBeInTheDocument();
    expect(screen.getByText('75 cm')).toBeInTheDocument();
    expect(screen.queryByText('Profundidad')).not.toBeInTheDocument();
  });

  it('renders nothing without measures', () => {
    const { container } = render(<ProductMeasures widthCm={null} depthCm={null} heightCm={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
