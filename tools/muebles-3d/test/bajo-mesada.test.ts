import { beforeAll, describe, expect, it } from 'vitest';
import { bajoMesada, MEDIDAS } from '../src/muebles/bajo-mesada.js';
import { armar, caja, cajaLocal, type MuebleArmado } from './ayudas.js';

describe('bajo mesada', () => {
  let m: MuebleArmado;
  beforeAll(async () => {
    m = await armar(bajoMesada);
  });

  const nodo = (nombre: string) => {
    const n = m.doc
      .getRoot()
      .listNodes()
      .find((x) => x.getName() === nombre);
    if (!n) throw new Error(`Falta el nodo ${nombre}`);
    return n;
  };

  it('mide 1,50 × 0,90 m y ~0,597 m de fondo con los tiradores', () => {
    const { min, max } = caja(m.doc);
    expect(max[0] - min[0]).toBeCloseTo(MEDIDAS.ancho, 3);
    expect(max[1] - min[1]).toBeCloseTo(MEDIDAS.alto, 3);
    expect(max[2] - min[2]).toBeGreaterThan(0.59);
    expect(max[2] - min[2]).toBeLessThan(0.6);
  });

  it('tiene las tres puertas, el cajón y los cuatro clips', () => {
    expect(
      m.doc
        .getRoot()
        .listAnimations()
        .map((a) => a.getName()),
    ).toEqual(['reposo', 'puertas', 'cajon', 'desarmar']);
    for (const n of ['puerta-vidrio', 'puerta-arco-izq', 'puerta-arco-der', 'cajon', 'mesada'])
      expect(nodo(n)).toBeTruthy();
  });

  it('la puerta derecha tiene la bisagra a la derecha y las otras a la izquierda', () => {
    expect(cajaLocal(nodo('puerta-arco-der')).max[0]).toBeLessThan(0.01);
    expect(cajaLocal(nodo('puerta-arco-der')).max[0]).toBeGreaterThan(-0.001);
    for (const n of ['puerta-vidrio', 'puerta-arco-izq']) {
      expect(cajaLocal(nodo(n)).min[0]).toBeGreaterThan(-0.01);
      expect(cajaLocal(nodo(n)).min[0]).toBeLessThan(0.001);
    }
  });

  it('usa madera en tres tonos, interior, granito, vidrio y metal', () => {
    expect(
      m.doc
        .getRoot()
        .listMaterials()
        .map((x) => x.getName())
        .sort(),
    ).toEqual(['granito', 'interior', 'madera-cerezo', 'madera-nogal', 'madera-roble', 'metal', 'vidrio']);
    const vidrio = m.doc
      .getRoot()
      .listMaterials()
      .find((x) => x.getName() === 'vidrio');
    expect(vidrio?.getAlphaMode()).toBe('BLEND');
  });

  it('la mesada mantiene el canto irregular con muchos menos triángulos que el boceto', () => {
    let triangulos = 0;
    for (const prim of nodo('mesada').getMesh()?.listPrimitives() ?? [])
      triangulos += (prim.getIndices()?.getCount() ?? 0) / 3;
    // El boceto usaba 28.320 solo en la mesada
    expect(triangulos).toBeLessThan(5000);
    // El canto del frente se come hasta 1 cm: no es un plano
    const { max } = cajaLocal(nodo('mesada'));
    const pos = nodo('mesada').getMesh()?.listPrimitives()[0].getAttribute('POSITION');
    const frente = new Set<number>();
    for (let i = 0; i < (pos?.getCount() ?? 0); i++) {
      const z = pos?.getElement(i, [0, 0, 0])[2] ?? 0;
      if (z > max[2] - 0.011) frente.add(Math.round(z * 1e4));
    }
    expect(frente.size).toBeGreaterThan(50);
  });
});
