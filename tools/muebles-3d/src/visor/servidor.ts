import { readdir, readFile, stat } from 'node:fs/promises';
import { createServer, type Server, type ServerResponse } from 'node:http';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Build state pushed to every open preview page. */
export type Aviso = { tipo: 'armando' } | { tipo: 'listo' } | { tipo: 'error'; detalle: string };

/** Local preview server for the generated `.glb` files. */
export interface Visor {
  servidor: Server;
  /** Pushes a build state to the open pages; the last one is replayed to pages that connect later. */
  avisar(aviso: Aviso): void;
}

const PAGINA = fileURLToPath(new URL('./pagina.html', import.meta.url));
// El mismo visor que usa la tienda: lo que se ve acá es lo que ve el cliente
const MODEL_VIEWER = createRequire(import.meta.url).resolve('@google/model-viewer/dist/model-viewer.min.js');

/**
 * Creates the preview server, without starting to listen.
 *
 * @param salida - Directory with the generated `.glb` files.
 * @returns The HTTP server and the function that notifies the open pages.
 */
export function crearVisor(salida: string): Visor {
  const paginas = new Set<ServerResponse>();
  let ultimo: Aviso = { tipo: 'listo' };
  const enviar = (res: ServerResponse, aviso: Aviso) => res.write(`data: ${JSON.stringify(aviso)}\n\n`);

  async function listar() {
    const archivos = (await readdir(salida).catch(() => [])).filter((a) => a.endsWith('.glb')).sort();
    return Promise.all(
      archivos.map(async (archivo) => {
        const { size, mtimeMs } = await stat(join(salida, archivo));
        return { nombre: archivo.slice(0, -4), bytes: size, version: Math.round(mtimeMs) };
      }),
    );
  }

  async function responder(ruta: string, res: ServerResponse): Promise<void> {
    const mandar = (tipo: string, cuerpo: string | Buffer) => {
      res.writeHead(200, { 'content-type': tipo, 'cache-control': 'no-store' }).end(cuerpo);
    };
    if (ruta === '/') return mandar('text/html; charset=utf-8', await readFile(PAGINA));
    if (ruta === '/model-viewer.js') return mandar('text/javascript; charset=utf-8', await readFile(MODEL_VIEWER));
    if (ruta === '/modelos') return mandar('application/json', JSON.stringify(await listar()));
    if (ruta === '/avisos') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      paginas.add(res);
      res.on('close', () => paginas.delete(res));
      enviar(res, ultimo);
      return;
    }
    // Solo se sirven los modelos listados: una ruta armada a mano no puede salir de la carpeta
    const modelo = (await listar()).find((m) => ruta === `/modelos/${m.nombre}.glb`);
    if (modelo) return mandar('model/gltf-binary', await readFile(join(salida, `${modelo.nombre}.glb`)));
    res.writeHead(404).end();
  }

  const servidor = createServer((req, res) => {
    const ruta = (req.url ?? '/').split('?')[0];
    responder(ruta, res).catch((error: unknown) => {
      console.error(error);
      if (res.headersSent) res.end();
      else res.writeHead(500).end();
    });
  });

  return {
    servidor,
    avisar(aviso) {
      ultimo = aviso;
      for (const res of paginas) enviar(res, aviso);
    },
  };
}
