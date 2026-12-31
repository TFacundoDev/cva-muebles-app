import { Logger } from '@nestjs/common';
import { ModelProcessingError } from '../../ports.js';
import { DisabledAiProvider, MeshyProvider } from '../meshy.provider.js';

const BASE = 'https://api.meshy.ai/openapi/v1';
const POLL_MS = 8000;
const photo = { data: Buffer.from('foto'), contentType: 'image/webp' };
const dataUri = `data:image/webp;base64,${Buffer.from('foto').toString('base64')}`;

const fetchMock = vi.fn();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const succeeded = () => json({ status: 'SUCCEEDED', model_urls: { glb: 'https://assets.test/m.glb' } });

beforeEach(() => {
  vi.useFakeTimers();
  fetchMock.mockReset();
  // Any unexpected request fails instead of reaching the network.
  fetchMock.mockRejectedValue(new Error('unexpected request'));
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Starts a generation and captures its outcome so a rejection is never left unhandled. */
function generate(images = [photo]) {
  const outcome: { value?: Buffer; error?: unknown } = {};
  const done = new MeshyProvider('secret-key').generateFromImages(images).then(
    (value) => {
      outcome.value = value;
    },
    (error) => {
      outcome.error = error;
    },
  );
  return { outcome, done };
}

async function expectFailure(run: ReturnType<typeof generate>, message: RegExp) {
  await vi.advanceTimersByTimeAsync(POLL_MS);
  await run.done;
  expect(run.outcome.error).toBeInstanceOf(ModelProcessingError);
  expect((run.outcome.error as Error).message).toMatch(message);
}

describe('MeshyProvider', () => {
  it('crea la tarea con una foto, autenticado y pidiendo .glb', async () => {
    fetchMock.mockResolvedValueOnce(json({ result: 'task-1' }));
    fetchMock.mockResolvedValueOnce(succeeded());
    fetchMock.mockResolvedValueOnce(new Response('modelo'));
    const run = generate();
    await vi.advanceTimersByTimeAsync(POLL_MS);
    await run.done;

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${BASE}/image-to-3d`);
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ Authorization: 'Bearer secret-key', 'Content-Type': 'application/json' });
    expect(JSON.parse(init.body)).toEqual({ image_url: dataUri, should_texture: true, target_formats: ['glb'] });
    expect(fetchMock.mock.calls[1][0]).toBe(`${BASE}/image-to-3d/task-1`);
    expect(fetchMock.mock.calls[2][0]).toBe('https://assets.test/m.glb');
    expect(run.outcome.value).toEqual(Buffer.from('modelo'));
  });

  it('con varias fotos usa el servicio de múltiples imágenes', async () => {
    fetchMock.mockResolvedValueOnce(json({ result: 'task-2' }));
    fetchMock.mockResolvedValueOnce(succeeded());
    fetchMock.mockResolvedValueOnce(new Response('modelo'));
    const run = generate([photo, photo]);
    await vi.advanceTimersByTimeAsync(POLL_MS);
    await run.done;

    expect(fetchMock.mock.calls[0][0]).toBe(`${BASE}/multi-image-to-3d`);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).image_urls).toEqual([dataUri, dataUri]);
    expect(fetchMock.mock.calls[1][0]).toBe(`${BASE}/multi-image-to-3d/task-2`);
  });

  it('consulta cada 8 segundos hasta que la tarea termina', async () => {
    fetchMock.mockResolvedValueOnce(json({ result: 'task-1' }));
    fetchMock.mockResolvedValueOnce(json({ status: 'PENDING' }));
    fetchMock.mockResolvedValueOnce(json({ status: 'IN_PROGRESS' }));
    fetchMock.mockResolvedValueOnce(succeeded());
    fetchMock.mockResolvedValueOnce(new Response('modelo'));
    const run = generate();

    await vi.advanceTimersByTimeAsync(POLL_MS - 1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(POLL_MS * 2);
    await run.done;
    expect(run.outcome.value).toEqual(Buffer.from('modelo'));
  });

  it('falla si el servicio no devuelve el identificador de la tarea', async () => {
    fetchMock.mockResolvedValueOnce(json({}));
    await expectFailure(generate(), /no aceptó las fotos/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['FAILED', { message: 'foto borrosa' }, /no pudo generar el modelo \(foto borrosa\)/],
    ['CANCELED', undefined, /no pudo generar el modelo\. Probá con otras fotos/],
  ])('falla si la tarea termina en %s', async (status, task_error, message) => {
    fetchMock.mockResolvedValueOnce(json({ result: 'task-1' }));
    fetchMock.mockResolvedValueOnce(json({ status, task_error }));
    await expectFailure(generate(), message);
  });

  it('falla si la tarea termina sin archivo .glb', async () => {
    fetchMock.mockResolvedValueOnce(json({ result: 'task-1' }));
    fetchMock.mockResolvedValueOnce(json({ status: 'SUCCEEDED', model_urls: {} }));
    await expectFailure(generate(), /no devolvió el modelo/);
  });

  it('falla si no se puede descargar el modelo generado', async () => {
    fetchMock.mockResolvedValueOnce(json({ result: 'task-1' }));
    fetchMock.mockResolvedValueOnce(succeeded());
    fetchMock.mockResolvedValueOnce(new Response('', { status: 404 }));
    await expectFailure(generate(), /No se pudo descargar/);
  });

  it.each([
    [401, /clave del servicio de IA no es válida/],
    [402, /No quedan créditos/],
    [500, /no respondió bien/],
  ])('traduce la respuesta HTTP %i a un mensaje claro', async (status, message) => {
    fetchMock.mockResolvedValueOnce(json({ detail: 'x' }, status));
    await expectFailure(generate(), message);
  });

  it('corta a los 20 minutos si la tarea no termina', async () => {
    fetchMock.mockResolvedValueOnce(json({ result: 'task-1' }));
    fetchMock.mockImplementation(async () => json({ status: 'IN_PROGRESS' }));
    const run = generate();

    await vi.advanceTimersByTimeAsync(20 * 60 * 1000 - POLL_MS);
    expect(run.outcome.error).toBeUndefined();
    await vi.advanceTimersByTimeAsync(POLL_MS);
    await run.done;
    expect(run.outcome.error).toBeInstanceOf(ModelProcessingError);
    expect((run.outcome.error as Error).message).toMatch(/tardó demasiado/);
    // One creation request plus one poll every 8 seconds.
    expect(fetchMock).toHaveBeenCalledTimes(1 + (20 * 60 * 1000) / POLL_MS);
  });
});

describe('DisabledAiProvider', () => {
  it('figura apagado y rechaza generar sin contactar la red', async () => {
    const provider = new DisabledAiProvider();
    expect(provider.enabled).toBe(false);
    await expect(provider.generateFromImages()).rejects.toThrow(
      new ModelProcessingError('La generación con IA no está configurada.'),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
