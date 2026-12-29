import { MAX_MODEL_UPLOAD_BYTES } from '@cva/shared';
import { type ModelJob, ModelProcessingError } from '../../ports.js';
import { AiPhotosSource } from '../ai-photos.source.js';
import { UploadedFileSource } from '../uploaded-file.source.js';

const job = (overrides: Partial<ModelJob> = {}): ModelJob => ({
  productId: 'p1',
  source: 'upload',
  originalPath: 'uploads/u1/a.glb',
  sourceImages: [],
  ...overrides,
});

function setupUpload(info: { size: number } | null = { size: 3 }) {
  const storage = {
    stat: vi.fn().mockResolvedValue(info),
    read: vi.fn().mockResolvedValue(Buffer.from('glb')),
  };
  return { source: new UploadedFileSource(storage as never), storage };
}

function setupAi(enabled = true) {
  const storage = { read: vi.fn(async (key: string) => Buffer.from(key)) };
  const provider = { enabled, generateFromImages: vi.fn().mockResolvedValue(Buffer.from('generated')) };
  return { source: new AiPhotosSource(storage as never, provider as never), storage, provider };
}

describe('UploadedFileSource', () => {
  it('atiende los orígenes subidos a mano', () => {
    expect(setupUpload().source.kinds).toEqual(['upload', 'scan', 'custom']);
  });

  it('devuelve los bytes del archivo subido, incluso en el tamaño máximo', async () => {
    const { source, storage } = setupUpload({ size: MAX_MODEL_UPLOAD_BYTES });
    await expect(source.fetchOriginal(job())).resolves.toEqual(Buffer.from('glb'));
    expect(storage.read).toHaveBeenCalledWith('uploads/u1/a.glb');
  });

  it('falla si el trabajo no tiene ruta de archivo', async () => {
    const { source, storage } = setupUpload();
    await expect(source.fetchOriginal(job({ originalPath: null }))).rejects.toThrow(
      new ModelProcessingError('No se encontró el archivo subido.'),
    );
    expect(storage.stat).not.toHaveBeenCalled();
  });

  it.each([
    ['ya no existe', null, /Volvé a subirlo/],
    ['supera el máximo', { size: MAX_MODEL_UPLOAD_BYTES + 1 }, /pesa demasiado/],
  ])('falla sin leer el archivo si %s', async (_case, info, message) => {
    const { source, storage } = setupUpload(info);
    const result = source.fetchOriginal(job());
    await expect(result).rejects.toThrow(ModelProcessingError);
    await expect(result).rejects.toThrow(message);
    expect(storage.read).not.toHaveBeenCalled();
  });
});

describe('AiPhotosSource', () => {
  const aiJob = job({ source: 'ai', originalPath: null, sourceImages: ['a.webp', 'b.webp'] });

  it('atiende solo el origen de IA', () => {
    expect(setupAi().source.kinds).toEqual(['ai']);
  });

  it('envía las fotos como WebP, en orden, y devuelve el modelo generado', async () => {
    const { source, provider } = setupAi();
    await expect(source.fetchOriginal(aiJob)).resolves.toEqual(Buffer.from('generated'));
    expect(provider.generateFromImages).toHaveBeenCalledWith([
      { data: Buffer.from('a.webp'), contentType: 'image/webp' },
      { data: Buffer.from('b.webp'), contentType: 'image/webp' },
    ]);
  });

  it.each([
    ['la IA está apagada', false, aiJob, /no está configurada/],
    ['no hay fotos', true, job({ source: 'ai', sourceImages: [] }), /Faltan las fotos/],
  ])('falla si %s', async (_case, enabled, input, message) => {
    const { source, storage, provider } = setupAi(enabled);
    const result = source.fetchOriginal(input);
    await expect(result).rejects.toThrow(ModelProcessingError);
    await expect(result).rejects.toThrow(message);
    expect(storage.read).not.toHaveBeenCalled();
    expect(provider.generateFromImages).not.toHaveBeenCalled();
  });

  it('propaga el error si no se puede leer una foto', async () => {
    const { source, storage, provider } = setupAi();
    storage.read.mockRejectedValueOnce(new Error('sin red'));
    await expect(source.fetchOriginal(aiJob)).rejects.toThrow('sin red');
    expect(provider.generateFromImages).not.toHaveBeenCalled();
  });
});
