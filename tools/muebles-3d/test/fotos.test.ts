import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { ajustarMedidas, type Pedido, type Punto } from '../src/fotos/ajuste.js';

const TAMANO: [number, number] = [1200, 1600];

/** Pixel que ve una cámara nivelada en `(cx, cy, cz)`, girada `giro` radianes hacia la derecha. */
function ver(x: number, y: number, z: number, [cx, cy, cz, giro, focal]: number[]): [number, number] {
  const [dx, dz] = [x - cx, z - cz];
  const lado = dx * Math.cos(giro) + dz * Math.sin(giro);
  const lejos = dx * Math.sin(giro) - dz * Math.cos(giro);
  return [600 + (focal * lado) / lejos, 800 - (focal * (y - cy)) / lejos];
}

/** Las esquinas de una caja de 1,20 × 0,90 × 0,45 m vistas desde una cámara. */
function esquinas(camara: number[]): Punto[] {
  const [ancho, alto, fondo] = [1.2, 0.9, 0.45];
  return [0, 1].flatMap((i) =>
    [0, 1].flatMap((j) =>
      [0, 1].map((k): Punto => {
        const pixel = ver(i * ancho, j * alto, -k * fondo, camara);
        return [i ? 'ancho' : 0, j ? 'alto' : 0, k ? '-fondo' : 0, ...pixel];
      }),
    ),
  );
}

const caja = (): Pedido => ({
  conocidas: { alto: 0.9 },
  incognitas: { ancho: 0.8, fondo: 0.7 },
  fotos: [
    { nombre: 'izquierda', tamano: TAMANO, puntos: esquinas([-1.1, 1.3, 2.4, 0.6, 1500]) },
    { nombre: 'derecha', tamano: TAMANO, puntos: esquinas([2.2, 1.2, 2.2, -0.55, 1500]) },
  ],
});

describe('medidas desde fotos', () => {
  it('recupera una caja conocida y desde dónde se sacó cada foto', () => {
    const { medidas, camaras, error } = ajustarMedidas(caja());
    expect(error).toBeLessThan(0.01);
    expect(medidas.ancho.valor).toBeCloseTo(1.2, 3);
    expect(medidas.fondo.valor).toBeCloseTo(0.45, 3);
    const [izquierda, derecha] = camaras;
    expect(izquierda.theta).toBeCloseTo((Math.atan2(-1.1 - 0.6, 2.4 + 0.225) * 180) / Math.PI, 1);
    expect(izquierda.distancia).toBeCloseTo(Math.hypot(1.7, 0.85, 2.625), 2);
    expect(izquierda.phi).toBeLessThan(90);
    expect(derecha.theta).toBeGreaterThan(0);
    expect(derecha.campo).toBeCloseTo((2 * Math.atan(800 / 1500) * 180) / Math.PI, 1);
  });

  it('señala el punto mal marcado', () => {
    const pedido = caja();
    pedido.fotos[1].puntos[3][3] += 60;
    const { foto, punto } = ajustarMedidas(pedido).desvios[0];
    expect({ foto, punto }).toEqual({ foto: 'derecha', punto: '0, alto, -fondo' });
  });

  it('el ejemplo del placard da las medidas con las que se armó', async () => {
    const pedido = JSON.parse(await readFile(new URL('../ejemplos/placard.json', import.meta.url), 'utf8'));
    const { medidas, error } = ajustarMedidas(pedido);
    expect(error).toBeLessThan(4);
    expect(medidas.ancho.valor).toBeCloseTo(1.62, 1);
    expect(medidas.fondo.valor).toBeCloseTo(0.54, 1);
    for (const { valor, min, max } of Object.values(medidas)) {
      expect(min).toBeLessThanOrEqual(valor);
      expect(max).toBeGreaterThanOrEqual(valor);
    }
  });

  it('explica qué falta en vez de inventar un resultado', () => {
    const con = (cambio: (p: Pedido) => void) => () => {
      const pedido = caja();
      cambio(pedido);
      return ajustarMedidas(pedido);
    };
    expect(con((p) => p.fotos[0].puntos.push(['anhco', 0, 0, 1, 1]))).toThrow('"anhco"');
    expect(con((p) => p.fotos[0].puntos.push(['ancho*2', 0, 0, 1, 1]))).toThrow('ancho*2');
    expect(con((p) => Object.assign(p.incognitas, { estante: 0.4 }))).toThrow('estante');
    expect(con((p) => Object.assign(p.incognitas, { alto: 1 }))).toThrow('a la vez: alto');
    expect(con((p) => Object.assign(p.conocidas, { alto: '0.9' }))).toThrow('"alto"');
    expect(con((p) => p.fotos[1].puntos[2].splice(3, 1))).toThrow('"derecha": [0,"alto",0,');
    expect(con((p) => p.fotos[0].puntos[0].splice(4, 1, '12,5'))).toThrow('"12,5"');
    expect(con((p) => Object.assign(p.fotos[0], { tamano: [1200] }))).toThrow('"tamano"');
    expect(con((p) => p.fotos[0].puntos.splice(3))).toThrow('al menos 4 puntos');
    expect(
      con((p) => {
        p.incognitas = { ...p.incognitas, ...p.conocidas };
        p.conocidas = {};
      }),
    ).toThrow('escala');
    expect(
      con((p) => {
        p.fotos = [{ ...p.fotos[0], puntos: [0, 2, 5, 7].map((i) => p.fotos[0].puntos[i]) }];
      }),
    ).toThrow('Faltan puntos');
  });
});
