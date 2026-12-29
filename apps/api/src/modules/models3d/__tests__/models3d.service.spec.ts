import { MAX_MODEL_UPLOAD_BYTES, type MeDto } from '@cva/shared';
import { BadRequestException, ForbiddenException, Logger, NotFoundException } from '@nestjs/common';
import type { Model3d } from '../../../generated/prisma/client.js';
import { Models3dService } from '../models3d.service.js';
import { ModelProcessingError } from '../ports.js';

const user: MeDto = { id: 'u1', email: 'm@test', displayName: 'María', avatarUrl: null, role: 'owner' };
const target = { widthCm: 100, depthCm: 50, heightCm: 80 };
const key = 'uploads/u1/mueble.glb';

afterEach(() => vi.restoreAllMocks());

const model = (overrides: Partial<Model3d> = {}): Model3d =>
  ({
    productId: 'p1',
    source: 'upload',
    status: 'ready',
    originalPath: null,
    sourceImages: [],
    glbPath: null,
    posterPath: null,
    sizeBytes: null,
    error: null,
    warning: null,
    targetWidth: 100,
    targetDepth: 50,
    targetHeight: 80,
    updatedAt: new Date('2026-11-15T12:00:00Z'),
    ...overrides,
  }) as Model3d;

/** In-memory repository so the status lifecycle runs as it would against the database. */
function setup(initial: Model3d[] = [], options: { aiEnabled?: boolean } = {}) {
  const rows = new Map(initial.map((row) => [row.productId, row]));
  const repository = {
    findByProduct: vi.fn(async (id: string) => rows.get(id) ?? null),
    findByProducts: vi.fn(async (ids: string[]) => [...rows.values()].filter((row) => ids.includes(row.productId))),
    productIdsWithModel: vi.fn().mockResolvedValue(['p1']),
    findUnfinished: vi.fn(async () =>
      [...rows.values()].filter((row) => row.status === 'pending' || row.status === 'processing'),
    ),
    upsert: vi.fn(async (id: string, data: Partial<Model3d>) => {
      const next = model({ ...rows.get(id), ...data, productId: id });
      rows.set(id, next);
      return next;
    }),
    update: vi.fn(async (id: string, data: Partial<Model3d>) => {
      const next = model({ ...rows.get(id), ...data });
      rows.set(id, next);
      return next;
    }),
    delete: vi.fn(async (id: string) => void rows.delete(id)),
  };
  const storage = {
    createUploadUrl: vi.fn(async (path: string, contentType: string) => ({ key: path, contentType })),
    stat: vi.fn().mockResolvedValue({ size: 10 }),
    write: vi.fn().mockResolvedValue(undefined),
    publicUrl: vi.fn((path: string) => `https://cdn.test/${path}`),
  };
  const media = {
    ingestImage: vi.fn(async (_user: MeDto, temp: string, folder: string) => `${folder}/${temp.split('/').pop()}`),
    removeFile: vi.fn().mockResolvedValue(undefined),
  };
  const processor = {
    process: vi.fn().mockResolvedValue({ glb: Buffer.from('optimized'), warning: 'Se escaló el modelo' }),
  };
  const webCache = { revalidate: vi.fn() };
  const ai = { enabled: options.aiEnabled ?? true };
  const uploadSource = {
    kinds: ['upload', 'scan', 'custom'],
    fetchOriginal: vi.fn().mockResolvedValue(Buffer.from('raw-upload')),
  };
  const aiSource = { kinds: ['ai'], fetchOriginal: vi.fn().mockResolvedValue(Buffer.from('raw-ai')) };
  const service = new Models3dService(
    repository as never,
    storage as never,
    media as never,
    processor as never,
    webCache as never,
    ai as never,
    [uploadSource, aiSource] as never,
  );
  vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  const logError = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  const statusOf = (id = 'p1') => rows.get(id)?.status;
  const removed = () => media.removeFile.mock.calls.map((call) => call[0]).filter(Boolean);
  return {
    service,
    repository,
    storage,
    media,
    processor,
    webCache,
    uploadSource,
    aiSource,
    rows,
    statusOf,
    removed,
    logError,
  };
}

/** Waits until the background queue has finished everything enqueued so far. */
const settled = (service: Models3dService) => (service as unknown as { queue: Promise<void> }).queue;

describe('Models3dService: capacidades y permiso de subida', () => {
  it.each([true, false])('informa si la generación con IA está disponible (%s)', (aiEnabled) => {
    expect(setup([], { aiEnabled }).service.aiEnabled).toBe(aiEnabled);
  });

  it('rechaza un modelo que supera el tamaño máximo', () => {
    const { service, storage } = setup();
    expect(() => service.createModelUpload(user, { contentType: '', sizeBytes: MAX_MODEL_UPLOAD_BYTES + 1 })).toThrow(
      new BadRequestException('El archivo pesa demasiado. El máximo es 100 MB'),
    );
    expect(storage.createUploadUrl).not.toHaveBeenCalled();
  });

  it.each([
    ['', 'application/octet-stream'],
    ['model/gltf-binary', 'model/gltf-binary'],
  ])('con tipo "%s" entrega una clave .glb propia como %s', async (contentType, expected) => {
    const { service, storage } = setup();
    await service.createModelUpload(user, { contentType, sizeBytes: MAX_MODEL_UPLOAD_BYTES });
    expect(storage.createUploadUrl).toHaveBeenCalledWith(
      expect.stringMatching(/^uploads\/u1\/[0-9a-f-]{36}\.glb$/),
      expected,
    );
  });
});

describe('Models3dService: iniciar un modelo', () => {
  it.each(['pending', 'processing'] as const)('no acepta otro mientras hay uno en estado %s', async (status) => {
    const { service, repository, media } = setup([model({ status })]);
    await expect(service.start(user, 'p1', target, { source: 'upload', key } as never)).rejects.toThrow(
      /Ya hay un modelo procesándose/,
    );
    expect(repository.upsert).not.toHaveBeenCalled();
    expect(media.removeFile).not.toHaveBeenCalled();
  });

  it('rechaza la generación con IA si no está configurada', async () => {
    const { service, repository, media } = setup([], { aiEnabled: false });
    await expect(
      service.start(user, 'p1', target, { source: 'ai', imageKeys: ['uploads/u1/a.jpg'] } as never),
    ).rejects.toThrow(new BadRequestException('La generación con IA no está configurada'));
    expect(media.ingestImage).not.toHaveBeenCalled();
    expect(repository.upsert).not.toHaveBeenCalled();
  });

  it.each([
    ['falta la clave', undefined, BadRequestException],
    ['la clave es de otra persona', 'uploads/u2/mueble.glb', ForbiddenException],
  ])('no registra una subida si %s', async (_case, badKey, type) => {
    const { service, repository } = setup();
    await expect(service.start(user, 'p1', target, { source: 'upload', key: badKey } as never)).rejects.toThrow(type);
    expect(repository.upsert).not.toHaveBeenCalled();
  });

  it('no registra una subida cuyo archivo no existe', async () => {
    const { service, repository, storage } = setup();
    storage.stat.mockResolvedValue(null);
    await expect(service.start(user, 'p1', target, { source: 'scan', key } as never)).rejects.toThrow(
      /No encontramos el archivo subido/,
    );
    expect(repository.upsert).not.toHaveBeenCalled();
  });

  it.each(['upload', 'scan', 'custom'] as const)('con origen %s queda pendiente con las medidas', async (source) => {
    const { service, repository } = setup();
    const dto = await service.start(user, 'p1', target, { source, key } as never);
    expect(dto).toMatchObject({ source, status: 'pending', glbUrl: null, error: null });
    expect(repository.upsert).toHaveBeenCalledWith('p1', {
      source,
      status: 'pending',
      originalPath: key,
      sourceImages: [],
      targetWidth: 100,
      targetDepth: 50,
      targetHeight: 80,
      error: null,
      warning: null,
    });
    await settled(service);
  });

  it('con IA procesa las fotos y usa el origen de IA', async () => {
    const { service, repository, media, aiSource, uploadSource, statusOf } = setup();
    await service.start(user, 'p1', target, {
      source: 'ai',
      imageKeys: ['uploads/u1/a.jpg', 'uploads/u1/b.jpg'],
    } as never);
    expect(media.ingestImage).toHaveBeenCalledWith(user, 'uploads/u1/a.jpg', 'models/p1/ia', 1536);
    expect(repository.upsert).toHaveBeenCalledWith(
      'p1',
      expect.objectContaining({ originalPath: null, sourceImages: ['models/p1/ia/a.jpg', 'models/p1/ia/b.jpg'] }),
    );
    await vi.waitFor(() => expect(statusOf()).toBe('ready'));
    expect(aiSource.fetchOriginal).toHaveBeenCalledWith({
      productId: 'p1',
      source: 'ai',
      originalPath: null,
      sourceImages: ['models/p1/ia/a.jpg', 'models/p1/ia/b.jpg'],
    });
    expect(uploadSource.fetchOriginal).not.toHaveBeenCalled();
  });

  it('limpia los restos de un intento fallido anterior', async () => {
    const previous = model({ status: 'error', originalPath: 'uploads/u1/viejo.glb', sourceImages: ['ia/x.webp'] });
    const { service, removed } = setup([previous]);
    await service.start(user, 'p1', target, { source: 'upload', key } as never);
    expect(removed()).toEqual(expect.arrayContaining(['uploads/u1/viejo.glb', 'ia/x.webp']));
    await settled(service);
  });
});

describe('Models3dService: procesamiento en segundo plano', () => {
  const published = () =>
    model({ status: 'ready', glbPath: 'models/p1/viejo.glb', posterPath: 'models/p1/viejo.webp', sizeBytes: 5 });

  it('al terminar queda listo con su peso y advertencia, y recién ahí borra lo anterior', async () => {
    const { service, repository, storage, media, processor, webCache, rows, statusOf, removed } = setup([published()]);
    await service.start(user, 'p1', target, { source: 'upload', key } as never);
    await vi.waitFor(() => expect(webCache.revalidate).toHaveBeenCalledWith('products'));

    expect(statusOf()).toBe('ready');
    expect(processor.process).toHaveBeenCalledWith(Buffer.from('raw-upload'), target);
    const glbPath = rows.get('p1')?.glbPath;
    expect(glbPath).toMatch(/^models\/p1\/[0-9a-f-]{36}\.glb$/);
    expect(storage.write).toHaveBeenCalledWith(glbPath, Buffer.from('optimized'), 'model/gltf-binary');
    expect(rows.get('p1')).toMatchObject({
      sizeBytes: 9,
      warning: 'Se escaló el modelo',
      error: null,
      posterPath: null,
      originalPath: null,
      sourceImages: [],
    });
    expect(removed()).toEqual(['models/p1/viejo.glb', 'models/p1/viejo.webp', key]);
    expect(repository.update.mock.calls.map((call) => call[1].status)).toEqual(['processing', 'ready']);
    const oldGlbRemoval = media.removeFile.mock.calls.findIndex((call) => call[0] === 'models/p1/viejo.glb');
    expect(repository.update.mock.invocationCallOrder[1]).toBeLessThan(
      media.removeFile.mock.invocationCallOrder[oldGlbRemoval],
    );
  });

  it.each([
    ['un error conocido muestra su mensaje', new ModelProcessingError('Archivo dañado.'), 'Archivo dañado.', 0],
    [
      'un error inesperado muestra un mensaje genérico y lo anota',
      new Error('boom'),
      'No se pudo procesar el modelo. Probá de nuevo o subí otro archivo.',
      1,
    ],
  ])('si falla, %s y conserva el modelo publicado', async (_case, failure, message, logged) => {
    const { service, processor, rows, statusOf, removed, webCache, logError } = setup([published()]);
    processor.process.mockRejectedValue(failure);
    await service.start(user, 'p1', target, { source: 'upload', key } as never);
    await vi.waitFor(() => expect(statusOf()).toBe('error'));

    expect(rows.get('p1')).toMatchObject({
      error: message,
      glbPath: 'models/p1/viejo.glb',
      posterPath: 'models/p1/viejo.webp',
    });
    expect(removed()).toEqual([]);
    expect(webCache.revalidate).not.toHaveBeenCalled();
    expect(logError).toHaveBeenCalledTimes(logged);
  });

  it('un origen sin adaptador queda con error', async () => {
    const { service, rows } = setup([model({ status: 'pending', source: 'otro' as never, originalPath: key })]);
    await service.onApplicationBootstrap();
    await settled(service);
    expect(rows.get('p1')).toMatchObject({ status: 'error', error: 'Origen de modelo no soportado.' });
  });

  it('procesa de a un modelo por vez', async () => {
    const { service, processor, statusOf } = setup();
    let release!: () => void;
    processor.process.mockReturnValueOnce(
      new Promise((resolve) => {
        release = () => resolve({ glb: Buffer.from('a'), warning: null });
      }),
    );
    await service.start(user, 'p1', target, { source: 'upload', key } as never);
    await service.start(user, 'p2', target, { source: 'upload', key: 'uploads/u1/otro.glb' } as never);
    await vi.waitFor(() => expect(processor.process).toHaveBeenCalledTimes(1));
    expect(statusOf('p2')).toBe('pending');
    release();
    await vi.waitFor(() => expect(statusOf('p2')).toBe('ready'));
  });

  it('si falla la base, lo anota y la cola sigue con el siguiente', async () => {
    const { service, repository, statusOf, logError } = setup();
    repository.update.mockRejectedValueOnce(new Error('base caída'));
    await service.start(user, 'p1', target, { source: 'upload', key } as never);
    await service.start(user, 'p2', target, { source: 'upload', key: 'uploads/u1/otro.glb' } as never);
    await vi.waitFor(() => expect(statusOf('p2')).toBe('ready'));
    expect(logError).toHaveBeenCalledWith('Cola de modelos: base caída');
  });
});

describe('Models3dService: recuperación al arrancar', () => {
  it.each([
    ['un archivo original', { originalPath: key }],
    ['fotos de origen', { source: 'ai' as const, sourceImages: ['models/p1/ia/a.webp'] }],
  ])('retoma un trabajo interrumpido que conserva %s', async (_case, inputs) => {
    const { service, statusOf } = setup([model({ status: 'processing', ...inputs })]);
    await service.onApplicationBootstrap();
    await vi.waitFor(() => expect(statusOf()).toBe('ready'));
  });

  it('marca con error un trabajo que ya no tiene de dónde retomarse', async () => {
    const { service, rows, processor } = setup([model({ status: 'pending' })]);
    await service.onApplicationBootstrap();
    await settled(service);
    expect(rows.get('p1')).toMatchObject({
      status: 'error',
      error: 'El procesamiento se interrumpió. Volvé a subir el modelo.',
    });
    expect(processor.process).not.toHaveBeenCalled();
  });
});

describe('Models3dService: vista previa', () => {
  it.each([
    ['no hay modelo', []],
    ['el modelo no tiene archivo listo', [model({ status: 'error' })]],
  ])('no acepta una vista previa si %s', async (_case, initial) => {
    const { service, media } = setup(initial);
    await expect(service.setPoster(user, 'p1', 'uploads/u1/p.png')).rejects.toThrow(/todavía no tiene un modelo/);
    expect(media.ingestImage).not.toHaveBeenCalled();
  });

  it('guarda la nueva vista previa, borra la anterior y regenera el catálogo', async () => {
    const { service, media, webCache, removed } = setup([
      model({ glbPath: 'models/p1/a.glb', posterPath: 'models/p1/vieja.webp' }),
    ]);
    const dto = await service.setPoster(user, 'p1', 'uploads/u1/p.png');
    expect(media.ingestImage).toHaveBeenCalledWith(user, 'uploads/u1/p.png', 'models/p1', 1200);
    expect(dto.posterUrl).toBe('https://cdn.test/models/p1/p.png');
    expect(removed()).toEqual(['models/p1/vieja.webp']);
    expect(webCache.revalidate).toHaveBeenCalledWith('products');
  });
});

describe('Models3dService: consultas', () => {
  it('devuelve el modelo para el panel con enlaces y fecha', async () => {
    const { service } = setup([model({ glbPath: 'a.glb', posterPath: 'a.webp', sizeBytes: 7, warning: 'aviso' })]);
    const expected = {
      source: 'upload',
      status: 'ready',
      glbUrl: 'https://cdn.test/a.glb',
      posterUrl: 'https://cdn.test/a.webp',
      sizeBytes: 7,
      error: null,
      warning: 'aviso',
      updatedAt: '2026-11-15T12:00:00.000Z',
    };
    await expect(service.getAdmin('p1')).resolves.toEqual(expected);
    await expect(service.getAdminOrFail('p1')).resolves.toEqual(expected);
  });

  it('sin modelo devuelve null, o 404 si es obligatorio', async () => {
    const { service } = setup();
    await expect(service.getAdmin('p1')).resolves.toBeNull();
    await expect(service.getAdminOrFail('p1')).rejects.toThrow(new NotFoundException('El producto no tiene modelo 3D'));
  });

  it('al público solo le muestra los modelos con archivo listo', async () => {
    const { service } = setup([
      model({ productId: 'p1', glbPath: 'a.glb', sizeBytes: 7 }),
      model({ productId: 'p2', status: 'error' }),
      model({ productId: 'p3', status: 'processing', glbPath: 'c.glb', posterPath: 'c.webp' }),
    ]);
    await expect(service.publicByProducts(['p1', 'p2', 'p3'])).resolves.toEqual(
      new Map([
        ['p1', { glbUrl: 'https://cdn.test/a.glb', posterUrl: null, sizeBytes: 7 }],
        ['p3', { glbUrl: 'https://cdn.test/c.glb', posterUrl: 'https://cdn.test/c.webp', sizeBytes: null }],
      ]),
    );
  });

  it('informa el estado de cada producto que tiene modelo', async () => {
    const { service } = setup([model({ productId: 'p1' }), model({ productId: 'p2', status: 'error' })]);
    await expect(service.statusByProducts(['p1', 'p2', 'p3'])).resolves.toEqual(
      new Map([
        ['p1', 'ready'],
        ['p2', 'error'],
      ]),
    );
  });

  it('sin productos no consulta la base', async () => {
    const { service, repository } = setup();
    await expect(service.publicByProducts([])).resolves.toEqual(new Map());
    await expect(service.statusByProducts([])).resolves.toEqual(new Map());
    expect(repository.findByProducts).not.toHaveBeenCalled();
  });

  it('lista los productos que tienen modelo', async () => {
    await expect(setup().service.productIdsWithModel()).resolves.toEqual(['p1']);
  });
});

describe('Models3dService: eliminar', () => {
  it('borra la fila, todos sus archivos y regenera el catálogo', async () => {
    const { service, rows, removed, webCache } = setup([
      model({ glbPath: 'a.glb', posterPath: 'a.webp', originalPath: 'o.glb', sourceImages: ['1.webp', '2.webp'] }),
    ]);
    await service.removeForProduct('p1');
    expect(rows.has('p1')).toBe(false);
    expect(removed()).toEqual(['a.glb', 'a.webp', 'o.glb', '1.webp', '2.webp']);
    expect(webCache.revalidate).toHaveBeenCalledWith('products');
  });

  it('sin modelo no hace nada', async () => {
    const { service, repository, media, webCache } = setup();
    await service.removeForProduct('p1');
    expect(repository.delete).not.toHaveBeenCalled();
    expect(media.removeFile).not.toHaveBeenCalled();
    expect(webCache.revalidate).not.toHaveBeenCalled();
  });
});
