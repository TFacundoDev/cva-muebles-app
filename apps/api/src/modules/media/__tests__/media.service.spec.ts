import { MAX_IMAGE_BYTES, type MeDto } from '@cva/shared';
import { BadRequestException, ForbiddenException, Logger, NotFoundException } from '@nestjs/common';
import sharp from 'sharp';
import { MediaService, READ_URL_TTL_SECONDS } from '../media.service.js';

const user: MeDto = { id: 'u1', email: 'm@test', displayName: 'María', avatarUrl: null, role: 'owner' };
const tempKey = 'uploads/u1/foto.jpg';
let photo: Buffer;

beforeAll(async () => {
  photo = await sharp({ create: { width: 300, height: 200, channels: 3, background: '#a52' } })
    .jpeg()
    .toBuffer();
});

afterEach(() => vi.restoreAllMocks());

const row = (id: string, productId = 'p1', sortOrder = 0) => ({
  id,
  productId,
  path: `products/${productId}/${id}.webp`,
  sortOrder,
});

function setup() {
  const repository = {
    listByProducts: vi.fn().mockResolvedValue([]),
    findById: vi.fn().mockResolvedValue(row('img-1')),
    count: vi.fn().mockResolvedValue(0),
    create: vi.fn().mockImplementation(async (data) => ({ id: 'img-new', ...data })),
    delete: vi.fn().mockResolvedValue(undefined),
    reorder: vi.fn().mockResolvedValue(undefined),
  };
  const storage = {
    createUploadUrl: vi.fn(async (key: string, contentType: string) => ({ key, contentType })),
    stat: vi.fn().mockResolvedValue({ size: photo.length }),
    read: vi.fn().mockResolvedValue(photo),
    write: vi.fn().mockResolvedValue(undefined),
    copy: vi.fn().mockResolvedValue(undefined),
    remove: vi.fn().mockResolvedValue(undefined),
    publicUrl: vi.fn((key: string) => `https://cdn.test/${key}`),
    signedReadUrl: vi.fn(async (key: string, ttl: number) => `https://firmado.test/${key}?ttl=${ttl}`),
  };
  const webCache = { revalidate: vi.fn() };
  const service = new MediaService(repository as never, storage as never, webCache as never);
  return { service, repository, storage, webCache };
}

/** Metadata of the image handed to storage.write. */
function writtenImage(storage: ReturnType<typeof setup>['storage']) {
  return sharp(storage.write.mock.calls[0][1] as Buffer).metadata();
}

describe('MediaService: permiso de subida', () => {
  it('rechaza un tipo de archivo no admitido', () => {
    const { service, storage } = setup();
    expect(() => service.createImageUpload(user, { contentType: 'image/gif', sizeBytes: 10 })).toThrow(
      new BadRequestException('Subí una foto en formato JPG, PNG o WebP'),
    );
    expect(storage.createUploadUrl).not.toHaveBeenCalled();
  });

  it('rechaza una foto que supera el tamaño máximo', () => {
    const { service, storage } = setup();
    expect(() => service.createImageUpload(user, { contentType: 'image/png', sizeBytes: MAX_IMAGE_BYTES + 1 })).toThrow(
      /pesa demasiado/,
    );
    expect(storage.createUploadUrl).not.toHaveBeenCalled();
  });

  it.each([
    ['image/jpeg', 'jpg'],
    ['image/png', 'png'],
    ['image/webp', 'webp'],
  ])('para %s entrega una clave .%s dentro de la carpeta de la persona', async (contentType, extension) => {
    const { service, storage } = setup();
    await service.createImageUpload(user, { contentType, sizeBytes: MAX_IMAGE_BYTES });
    expect(storage.createUploadUrl).toHaveBeenCalledWith(
      expect.stringMatching(new RegExp(`^uploads/u1/[0-9a-f-]{36}\\.${extension}$`)),
      contentType,
    );
  });

  it('limpia caracteres peligrosos del identificador de la persona', async () => {
    const { service, storage } = setup();
    await service.createImageUpload({ ...user, id: '../u/1' }, { contentType: 'image/png', sizeBytes: 1 });
    expect(storage.createUploadUrl.mock.calls[0][0]).toMatch(/^uploads\/u1\//);
  });
});

describe('MediaService: procesar una foto subida', () => {
  it.each(['uploads/u2/foto.jpg', 'uploads/u1/../u2/foto.jpg'])(
    'no toca un archivo que no es de la persona (%s)',
    async (key) => {
      const { service, storage } = setup();
      await expect(service.ingestImage(user, key, 'products/p1')).rejects.toThrow(ForbiddenException);
      expect(storage.stat).not.toHaveBeenCalled();
      expect(storage.remove).not.toHaveBeenCalled();
    },
  );

  it('avisa si el archivo subido no existe', async () => {
    const { service, storage } = setup();
    storage.stat.mockResolvedValue(null);
    await expect(service.ingestImage(user, tempKey, 'products/p1')).rejects.toThrow(/No encontramos la foto/);
    expect(storage.read).not.toHaveBeenCalled();
    expect(storage.write).not.toHaveBeenCalled();
  });

  it('borra sin leerlo un archivo que supera el máximo', async () => {
    const { service, storage } = setup();
    storage.stat.mockResolvedValue({ size: MAX_IMAGE_BYTES + 1 });
    await expect(service.ingestImage(user, tempKey, 'products/p1')).rejects.toThrow(/pesa demasiado/);
    expect(storage.remove).toHaveBeenCalledWith(tempKey);
    expect(storage.read).not.toHaveBeenCalled();
  });

  it('rechaza y borra un archivo que no es una imagen', async () => {
    const { service, storage } = setup();
    storage.read.mockResolvedValue(Buffer.from('esto no es una foto'));
    await expect(service.ingestImage(user, tempKey, 'products/p1')).rejects.toThrow(
      new BadRequestException('El archivo no es una imagen válida'),
    );
    expect(storage.remove).toHaveBeenCalledWith(tempKey);
    expect(storage.write).not.toHaveBeenCalled();
  });

  it('guarda un WebP en la carpeta destino, sin agrandarlo, y después borra la temporal', async () => {
    const { service, storage } = setup();
    const key = await service.ingestImage(user, tempKey, 'products/p1');
    expect(key).toMatch(/^products\/p1\/[0-9a-f-]{36}\.webp$/);
    expect(storage.write).toHaveBeenCalledWith(key, expect.any(Buffer), 'image/webp');
    expect(await writtenImage(storage)).toMatchObject({ format: 'webp', width: 300, height: 200 });
    expect(storage.remove).toHaveBeenCalledExactlyOnceWith(tempKey);
    expect(storage.write.mock.invocationCallOrder[0]).toBeLessThan(storage.remove.mock.invocationCallOrder[0]);
  });

  it.each([150, { maxSide: 150 }])('reduce el lado mayor al límite pedido (%o)', async (options) => {
    const { service, storage } = setup();
    await service.ingestImage(user, tempKey, 'products/p1', options);
    expect(await writtenImage(storage)).toMatchObject({ width: 150, height: 100 });
  });

  it('sin límite indicado reduce a 1600 px de lado mayor', async () => {
    const { service, storage } = setup();
    const big = await sharp({ create: { width: 2000, height: 1000, channels: 3, background: '#000' } })
      .png()
      .toBuffer();
    storage.read.mockResolvedValue(big);
    await service.ingestImage(user, tempKey, 'products/p1');
    expect(await writtenImage(storage)).toMatchObject({ width: 1600, height: 800 });
  });

  it('con recorte cuadrado entrega exactamente ese tamaño', async () => {
    const { service, storage } = setup();
    await service.ingestImage(user, tempKey, 'avatars/u1', { square: 64 });
    expect(await writtenImage(storage)).toMatchObject({ width: 64, height: 64 });
  });

  it('si no se puede guardar la versión final, propaga el error y conserva la temporal', async () => {
    const { service, storage } = setup();
    storage.write.mockRejectedValue(new Error('sin espacio'));
    await expect(service.ingestImage(user, tempKey, 'products/p1')).rejects.toThrow('sin espacio');
    expect(storage.remove).not.toHaveBeenCalled();
  });
});

describe('MediaService: enlaces y borrado de archivos', () => {
  it('a un archivo privado le da un enlace firmado con vencimiento', async () => {
    const { service, storage } = setup();
    await expect(service.readUrl('private/a.webp')).resolves.toBe(
      `https://firmado.test/private/a.webp?ttl=${READ_URL_TTL_SECONDS}`,
    );
    expect(storage.publicUrl).not.toHaveBeenCalled();
  });

  it('a un archivo público le da su enlace directo', async () => {
    const { service, storage } = setup();
    await expect(service.readUrl('a.webp')).resolves.toBe('https://cdn.test/a.webp');
    expect(storage.signedReadUrl).not.toHaveBeenCalled();
  });

  it('copia una imagen ya procesada como WebP', async () => {
    const { service, storage } = setup();
    await service.copyImage('private/a.webp', 'a.webp');
    expect(storage.copy).toHaveBeenCalledWith('private/a.webp', 'a.webp', 'image/webp');
  });

  it('si el almacenamiento falla al borrar, solo lo anota', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const { service, storage } = setup();
    storage.remove.mockRejectedValue(new Error('sin red'));
    await expect(service.removeFile('a.webp')).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('a.webp: sin red'));
  });

  it.each([null, undefined, ''])('no intenta borrar una clave vacía (%o)', async (key) => {
    const { service, storage } = setup();
    await service.removeFile(key);
    expect(storage.remove).not.toHaveBeenCalled();
  });

  it('si no se puede borrar un archivo público, responde 503', async () => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const { service, storage } = setup();
    storage.remove.mockRejectedValue(new Error('sin red'));
    await expect(service.removePublicFile('a.webp')).rejects.toMatchObject({
      status: 503,
      message: expect.stringContaining('sitio público'),
    });
  });
});

describe('MediaService: fotos de productos', () => {
  it('no acepta una foto número 13', async () => {
    const { service, repository, storage } = setup();
    repository.count.mockResolvedValue(12);
    await expect(service.addProductImage(user, 'p1', tempKey)).rejects.toThrow(/hasta 12 fotos/);
    expect(storage.stat).not.toHaveBeenCalled();
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('agrega la foto al final y regenera el catálogo', async () => {
    const { service, repository, webCache } = setup();
    repository.count.mockResolvedValue(11);
    const image = await service.addProductImage(user, 'p1', tempKey);
    const { path } = repository.create.mock.calls[0][0];
    expect(path).toMatch(/^products\/p1\/.+\.webp$/);
    expect(repository.create).toHaveBeenCalledWith({ productId: 'p1', path, sortOrder: 11 });
    expect(image).toEqual({ id: 'img-new', url: `https://cdn.test/${path}`, sortOrder: 11 });
    expect(webCache.revalidate).toHaveBeenCalledWith('products');
  });

  it('si la base falla, borra el archivo nuevo y propaga el error', async () => {
    const { service, repository, storage, webCache } = setup();
    repository.create.mockRejectedValue(new Error('base caída'));
    await expect(service.addProductImage(user, 'p1', tempKey)).rejects.toThrow('base caída');
    expect(storage.remove).toHaveBeenCalledWith(repository.create.mock.calls[0][0].path);
    expect(webCache.revalidate).not.toHaveBeenCalled();
  });

  it('si el producto no existe responde 404 y borra el archivo nuevo', async () => {
    const { service, repository, storage } = setup();
    repository.create.mockRejectedValue(Object.assign(new Error('fk'), { code: 'P2003' }));
    await expect(service.addProductImage(user, 'p1', tempKey)).rejects.toThrow(
      new NotFoundException('El producto no existe'),
    );
    expect(storage.remove).toHaveBeenCalledWith(repository.create.mock.calls[0][0].path);
  });

  it.each([
    ['no existe', null],
    ['es de otro producto', row('img-1', 'p2')],
  ])('si la foto %s responde 404 y no borra nada', async (_case, found) => {
    const { service, repository, storage, webCache } = setup();
    repository.findById.mockResolvedValue(found);
    await expect(service.removeProductImage('p1', 'img-1')).rejects.toThrow(new NotFoundException('La foto no existe'));
    expect(repository.delete).not.toHaveBeenCalled();
    expect(storage.remove).not.toHaveBeenCalled();
    expect(webCache.revalidate).not.toHaveBeenCalled();
  });

  it('al quitar una foto borra primero la fila, después el archivo, y regenera el catálogo', async () => {
    const { service, repository, storage, webCache } = setup();
    await service.removeProductImage('p1', 'img-1');
    expect(repository.delete).toHaveBeenCalledWith('img-1');
    expect(storage.remove).toHaveBeenCalledWith('products/p1/img-1.webp');
    expect(repository.delete.mock.invocationCallOrder[0]).toBeLessThan(storage.remove.mock.invocationCallOrder[0]);
    expect(webCache.revalidate).toHaveBeenCalledWith('products');
  });

  it('al reordenar guarda el orden, regenera el catálogo y devuelve las fotos', async () => {
    const { service, repository, webCache } = setup();
    repository.listByProducts.mockResolvedValue([row('b', 'p1', 0), row('a', 'p1', 1)]);
    const images = await service.reorderProductImages('p1', ['b', 'a']);
    expect(repository.reorder).toHaveBeenCalledWith('p1', ['b', 'a']);
    expect(webCache.revalidate).toHaveBeenCalledWith('products');
    expect(images.map((image) => [image.id, image.sortOrder])).toEqual([
      ['b', 0],
      ['a', 1],
    ]);
  });

  it('reordenar un producto sin fotos devuelve una lista vacía', async () => {
    const { service } = setup();
    await expect(service.reorderProductImages('p1', [])).resolves.toEqual([]);
  });

  it('agrupa las fotos por producto respetando el orden', async () => {
    const { service, repository } = setup();
    repository.listByProducts.mockResolvedValue([row('a', 'p1'), row('c', 'p2'), row('b', 'p1', 1)]);
    const grouped = await service.listByProducts(['p1', 'p2', 'p3']);
    expect(grouped.get('p1')?.map((image) => image.id)).toEqual(['a', 'b']);
    expect(grouped.get('p2')).toEqual([{ id: 'c', url: 'https://cdn.test/products/p2/c.webp', sortOrder: 0 }]);
    expect(grouped.has('p3')).toBe(false);
  });

  it('sin productos no consulta la base', async () => {
    const { service, repository } = setup();
    await expect(service.listByProducts([])).resolves.toEqual(new Map());
    expect(repository.listByProducts).not.toHaveBeenCalled();
  });

  it('al eliminar un producto borra todos sus archivos aunque uno falle', async () => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const { service, repository, storage } = setup();
    repository.listByProducts.mockResolvedValue([row('a'), row('b')]);
    storage.remove.mockRejectedValueOnce(new Error('sin red'));
    await service.removeAllForProduct('p1');
    expect(repository.listByProducts).toHaveBeenCalledWith(['p1']);
    expect(storage.remove.mock.calls).toEqual([['products/p1/a.webp'], ['products/p1/b.webp']]);
  });
});
