import { mkdir } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { dirname, join, parse, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { type Browser, chromium } from '@playwright/test';
import { MOVIMIENTOS } from '../contrato.js';
import { MUEBLES } from '../muebles/index.js';
import { crearVisor } from '../visor/servidor.js';
import { ponerAlLado } from './montaje.js';

/** Saca fotos del modelo ya armado, para mirarlo o compararlo con una foto real. */
const USO = `Uso: pnpm capturas <mueble> [opciones]
  --camara="<giro> <altura> <distancia>"  una sola toma, por ejemplo --camara="-32deg 80deg 105%"
  --campo=<grados>                        campo de visión vertical (30 si no se indica)
  --abrir=<puertas,cajon>                 movimientos abiertos en esa toma
  --foto=<archivo>                        foto real para poner al lado de esa toma`;

interface Toma {
  nombre: string;
  camara: string;
  abrir?: string[];
}
const TOMAS: Toma[] = [
  { nombre: 'frente', camara: '0deg 85deg 105%' },
  { nombre: 'tres-cuartos', camara: '-32deg 80deg 105%' },
  { nombre: 'costado', camara: '90deg 85deg 105%' },
  { nombre: 'detalle', camara: '-20deg 85deg 42%' },
  { nombre: 'puertas', camara: '-10deg 80deg 110%', abrir: ['puertas'] },
  { nombre: 'cajon', camara: '-30deg 66deg 115%', abrir: ['cajon'] },
];

function salirCon(mensaje: string): never {
  console.error(mensaje);
  process.exit(1);
}

function leerOpciones() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        camara: { type: 'string' },
        campo: { type: 'string', default: '30' },
        abrir: { type: 'string' },
        foto: { type: 'string' },
      },
    });
  } catch (error) {
    return salirCon(`${(error as Error).message}\n${USO}`);
  }
}

const { values, positionals } = leerOpciones();
const [nombre] = positionals;
if (positionals.length !== 1 || !Object.hasOwn(MUEBLES, nombre)) {
  salirCon(`${USO}\nMuebles: ${Object.keys(MUEBLES).join(', ')}`);
}
if (!(Number(values.campo) > 0)) salirCon(`--campo tiene que ser un número de grados\n${USO}`);
if (values.camara && !/^-?[\d.]+deg [\d.]+deg [\d.]+(%|m)$/.test(values.camara)) {
  salirCon(`No se entiende la cámara "${values.camara}"\n${USO}`);
}
const abrir = values.abrir?.split(',') ?? [];
const desconocido = abrir.find((clip) => !MOVIMIENTOS.some((m) => m === clip));
if (desconocido !== undefined) salirCon(`No existe el movimiento "${desconocido}". Hay: ${MOVIMIENTOS.join(', ')}`);
if (!values.camara && (values.foto || abrir.length)) salirCon(`--foto y --abrir van junto con --camara\n${USO}`);

/** El Chromium de Playwright o, si no está instalado, el Chrome de la computadora. */
async function abrirNavegador(): Promise<Browser> {
  // Con placa de video en Windows; por software donde no suele haber una, como en la nube
  const args =
    process.platform === 'win32'
      ? ['--use-angle=d3d11', '--enable-gpu']
      : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  try {
    return await chromium.launch({ args });
  } catch {
    return chromium.launch({ channel: 'chrome', args }).catch((error: Error) => {
      const instalar = 'pnpm --filter @cva/muebles-3d exec playwright install chromium';
      return salirCon(`No se pudo abrir un navegador. Instalalo con: ${instalar}\n${error.message}`);
    });
  }
}

const salida = fileURLToPath(new URL('../../salida/', import.meta.url));
const carpeta = join(salida, 'capturas', nombre);
await mkdir(carpeta, { recursive: true });

const foto = values.foto && resolve(process.env.INIT_CWD ?? '.', values.foto);
if (foto && !relative(carpeta, dirname(foto))) {
  salirCon('La foto está en la carpeta de las capturas y se podría pisar: movela a otro lado');
}

const { servidor } = crearVisor(salida);
await new Promise<void>((listo) => servidor.listen(0, '127.0.0.1', listo));
const navegador = await abrirNavegador();
try {
  const pagina = await navegador.newPage({ viewport: { width: 900, height: 820 } });
  const cargar = async () => {
    await pagina.goto(`http://127.0.0.1:${(servidor.address() as AddressInfo).port}/#${nombre}`);
    // La página escribe los datos al final de la carga: recién ahí no vuelve a tocar la cámara
    await pagina.waitForFunction(`document.getElementById('datos').textContent !== ''`, null, { timeout: 60_000 });
    // Un relleno vacío tapa la barra de carga, que si no sale en la imagen
    await pagina.evaluate(
      `document.getElementById('visor').insertAdjacentHTML('beforeend', '<div slot="progress-bar"></div>')`,
    );
  };
  await cargar();
  const clips = (await pagina.evaluate(`document.getElementById('visor').availableAnimations`)) as string[];
  const falta = abrir.find((clip) => !clips.includes(clip));
  if (falta) throw new Error(`"${nombre}" no tiene el movimiento "${falta}"`);

  const tomas = values.camara
    ? [{ nombre: foto ? parse(foto).name : 'toma', camara: values.camara, abrir }]
    : TOMAS.filter((t) => t.abrir?.every((clip) => clips.includes(clip)) ?? true);
  let algoAbierto = false;
  for (const toma of tomas) {
    // Sacar una animación no devuelve las piezas a su lugar: hay que empezar con el modelo recién cargado
    if (algoAbierto) {
      await pagina.goto('about:blank');
      await cargar();
    }
    algoAbierto = Boolean(toma.abrir?.length);
    // Va como texto porque corre en la página, no en Node
    await pagina.evaluate(`(async ({ camara, abrir, campo }) => {
      const visor = document.getElementById('visor');
      visor.minCameraOrbit = 'auto 0deg 0%';
      visor.maxCameraOrbit = 'auto 180deg 100m';
      visor.minFieldOfView = '1deg';
      visor.maxFieldOfView = '120deg';
      visor.fieldOfView = campo + 'deg';
      visor.cameraOrbit = camara;
      await visor.updateComplete;
      visor.jumpCameraToGoal();
      for (const clip of abrir) visor.appendAnimation(clip, { repetitions: 1, time: 0.999 });
    })(${JSON.stringify({ camara: toma.camara, abrir: toma.abrir ?? [], campo: Number(values.campo) })})`);
    // Tiempo para que termine de dibujar la sombra y la animación
    await pagina.waitForTimeout(700);
    const archivo = join(carpeta, `${toma.nombre}.png`);
    const imagen = await pagina.locator('#visor').screenshot({ path: archivo });
    console.log(archivo);
    if (foto) {
      const montaje = join(carpeta, `${toma.nombre}-comparacion.png`);
      await ponerAlLado(foto, imagen, montaje);
      console.log(montaje);
    }
  }
} finally {
  await navegador.close();
  servidor.closeAllConnections();
  servidor.close();
}
