import { spawn } from 'node:child_process';
import { watch } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { createRequire } from 'node:module';
import { sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearVisor } from './servidor.js';

/** Abre los modelos en el navegador y los rearma al guardar. Uso: pnpm ver [--sin-abrir] */
const PUERTO = Number(process.env.PORT ?? 5180);
const raiz = fileURLToPath(new URL('../../', import.meta.url));
const TSX = createRequire(import.meta.url).resolve('tsx/cli');

const { servidor, avisar } = crearVisor(fileURLToPath(new URL('../../salida/', import.meta.url)));

let armando = false;
let pendiente = false;

/** Rearma en otro proceso: así toma el código recién guardado y un error no tira el visor. */
function armar(): void {
  if (armando) {
    pendiente = true;
    return;
  }
  armando = true;
  avisar({ tipo: 'armando' });
  const hijo = spawn(process.execPath, [TSX, 'src/construir.ts'], { cwd: raiz });
  let errores = '';
  hijo.stdout.pipe(process.stdout);
  hijo.stderr.on('data', (d: Buffer) => {
    errores += d;
    process.stderr.write(d);
  });
  hijo.on('error', (e) => {
    errores += e.message;
  });
  hijo.on('close', (codigo) => {
    armando = false;
    if (pendiente) {
      pendiente = false;
      armar();
    } else if (codigo === 0) avisar({ tipo: 'listo' });
    else avisar({ tipo: 'error', detalle: errores.trim() || `El armado terminó con código ${codigo}` });
  });
}

let espera: NodeJS.Timeout | undefined;
watch(fileURLToPath(new URL('../', import.meta.url)), { recursive: true }, (_, archivo) => {
  // Los archivos del visor no cambian los muebles
  if (!archivo?.endsWith('.ts') || archivo.startsWith(`visor${sep}`)) return;
  clearTimeout(espera);
  espera = setTimeout(armar, 200);
});

function abrir(url: string): void {
  const [comando, ...args] =
    process.platform === 'win32'
      ? ['cmd', '/c', 'start', '', url]
      : [process.platform === 'darwin' ? 'open' : 'xdg-open', url];
  spawn(comando, args, { stdio: 'ignore', detached: true })
    .on('error', () => console.log('No se pudo abrir el navegador: entrá a mano a la dirección de arriba.'))
    .unref();
}

servidor.on('error', (e: NodeJS.ErrnoException) => {
  if (e.code !== 'EADDRINUSE') throw e;
  // Puerto ocupado: cualquiera libre sirve
  servidor.listen(0, '127.0.0.1');
});
servidor.on('listening', () => {
  const url = `http://localhost:${(servidor.address() as AddressInfo).port}`;
  console.log(`Visor en ${url} (Ctrl+C para cerrar)`);
  if (!process.argv.includes('--sin-abrir')) abrir(url);
});
servidor.listen(PUERTO, '127.0.0.1');
armar();
