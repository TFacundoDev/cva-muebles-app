import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { LIMITES, medir } from './contrato.js';
import { armarDocumento, crearIO } from './exportar.js';
import { MUEBLES } from './muebles/index.js';
import { crearCatalogo } from './piezas/materiales.js';

/** Arma cada mueble y lo deja en salida/. Uso: pnpm build [nombre...] */
const pedidos = process.argv.slice(2);
const nombres = pedidos.length ? pedidos : Object.keys(MUEBLES);
const salida = fileURLToPath(new URL('../salida/', import.meta.url));
await mkdir(salida, { recursive: true });

const catalogo = await crearCatalogo();
let fallas = 0;
for (const nombre of nombres) {
  // hasOwn: un nombre como "constructor" o "toString" no debe resolver a algo del prototipo
  if (!Object.hasOwn(MUEBLES, nombre)) {
    console.error(`No existe el mueble "${nombre}". Hay: ${Object.keys(MUEBLES).join(', ')}`);
    fallas++;
    continue;
  }
  const doc = armarDocumento(MUEBLES[nombre](), catalogo);
  const glb = await crearIO().writeBinary(doc);
  await writeFile(`${salida}${nombre}.glb`, glb);
  const m = medir(doc);
  const kb = (glb.byteLength / 1024).toFixed(0);
  console.log(
    `${nombre}.glb: ${kb} KB, ${m.triangulos} triángulos, ${m.materiales} materiales (${m.transparentes} transparentes), textura máx ${m.ladoTexturaMax} px`,
  );
  // Los mismos límites que verifican los tests: si se pasa alguno, el build falla
  if (
    glb.byteLength > LIMITES.bytes ||
    m.triangulos > LIMITES.triangulos ||
    m.materiales > LIMITES.materiales ||
    m.transparentes > LIMITES.transparentes ||
    m.ladoTexturaMax > LIMITES.ladoTextura
  ) {
    console.error(`  ${nombre} se pasa de los límites del contrato`);
    fallas++;
  }
}
process.exitCode = fallas ? 1 : 0;
