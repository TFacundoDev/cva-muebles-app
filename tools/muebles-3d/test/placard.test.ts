import { beforeAll, describe, expect, it } from 'vitest';
import { MEDIDAS, placard } from '../src/muebles/placard.js';
import { armar, caja, cajaLocal, type MuebleArmado } from './ayudas.js';

describe('placard', () => {
  let m: MuebleArmado;
  beforeAll(async () => {
    m = await armar(placard);
  });

  const nodo = (nombre: string) => {
    const n = m.doc
      .getRoot()
      .listNodes()
      .find((x) => x.getName() === nombre);
    if (!n) throw new Error(`Falta el nodo ${nombre}`);
    return n;
  };

  it('mide 1,62 × 2,00 m y ~0,61 m de fondo con las puertas y los tiradores', () => {
    const { min, max } = caja(m.doc);
    expect(max[0] - min[0]).toBeCloseTo(MEDIDAS.ancho, 3);
    expect(max[1] - min[1]).toBeCloseTo(MEDIDAS.alto, 3);
    expect(max[2] - min[2]).toBeGreaterThan(0.6);
    expect(max[2] - min[2]).toBeLessThan(0.615);
  });

  it('tiene cuatro puertas y cuatro cajones que se mueven', () => {
    expect(m.mueble.piezas.filter((p) => p.apertura).map((p) => p.nombre)).toEqual([
      'puerta-izq',
      'puerta-centro',
      'puerta-der',
      'puerta-chica',
    ]);
    expect(m.mueble.piezas.filter((p) => p.recorrido)).toHaveLength(4);
  });

  it('solo la puerta izquierda tiene la bisagra a la izquierda', () => {
    const bisagras = m.mueble.piezas.filter((p) => p.apertura).map((p) => p.bisagra);
    expect(bisagras).toEqual(['izq', 'der', 'der', 'der']);
  });

  it('cerrado, ninguna puerta ni cajón se superpone con otro', () => {
    const frentes = m.mueble.piezas
      .filter((p) => p.apertura || p.recorrido)
      .map((p) => {
        const { min, max } = cajaLocal(nodo(p.nombre));
        const [px, py] = p.posicion;
        // Los pernos de las bisagras asoman 8 mm del canto
        return { nombre: p.nombre, x0: min[0] + px + 0.008, x1: max[0] + px - 0.008, y0: min[1] + py, y1: max[1] + py };
      });
    for (const a of frentes) {
      for (const b of frentes) {
        if (a.nombre >= b.nombre) continue;
        const seCruzan = a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
        expect(seCruzan, `${a.nombre} con ${b.nombre}`).toBe(false);
      }
    }
  });

  it('cada cajón de abajo sale más que el de arriba', () => {
    const recorrido = (nombre: string) => m.mueble.piezas.find((p) => p.nombre === nombre)?.recorrido ?? 0;
    expect(recorrido('cajon-abajo')).toBeGreaterThan(recorrido('cajon-medio'));
    expect(recorrido('cajon-medio')).toBeGreaterThan(recorrido('cajon-chico-izq'));
  });
});
