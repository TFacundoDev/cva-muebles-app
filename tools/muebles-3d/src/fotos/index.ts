import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ajustarMedidas, type Pedido } from './ajuste.js';

/** Calcula las medidas de un mueble desde sus fotos. Uso: pnpm medir <archivo.json> */
const archivo = process.argv[2];
if (!archivo) {
  console.error('Uso: pnpm medir <archivo.json> (ejemplo: tools/muebles-3d/ejemplos/placard.json)');
  process.exit(1);
}
// pnpm cambia la carpeta de trabajo: la ruta se lee desde donde se escribió el comando
const pedido: Pedido = JSON.parse(await readFile(resolve(process.env.INIT_CWD ?? '.', archivo), 'utf8'));
const { medidas, camaras, error, desvios } = ajustarMedidas(pedido);

const cm = (m: number) => (m * 100).toFixed(1);
console.log('Medidas en cm (rango si la focal estuviera corrida un 20 %):');
for (const [nombre, { valor, min, max }] of Object.entries(medidas)) {
  const dudosa = max - min > 0.1 * Math.abs(valor) ? '  <- poco confiable' : '';
  console.log(`  ${nombre.padEnd(16)} ${cm(valor).padStart(6)}  (${cm(min)} a ${cm(max)})${dudosa}`);
}

console.log(`\nError medio: ${error.toFixed(1)} px. Los puntos que peor cierran:`);
for (const { foto, punto, pixeles } of desvios.slice(0, 5)) {
  console.log(`  ${pixeles.toFixed(1).padStart(5)} px  ${foto}: ${punto}`);
}

console.log('\nPara comparar el modelo con cada foto desde el mismo lugar:');
for (const c of camaras) {
  const orbita = `${c.theta.toFixed(1)}deg ${c.phi.toFixed(1)}deg ${c.distancia.toFixed(2)}m`;
  console.log(`  ${c.nombre}: pnpm capturas <mueble> --camara="${orbita}" --campo=${c.campo.toFixed(0)} --foto=<foto>`);
}
