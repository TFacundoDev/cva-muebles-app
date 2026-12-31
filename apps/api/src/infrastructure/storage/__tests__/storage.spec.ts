import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { LocalStorage } from '../local.storage.js';
import { R2Storage } from '../r2.storage.js';
import { LocalUploadController } from '../storage.module.js';

const KEY = 'private/gallery/a.webp';

describe('LocalStorage: archivos privados', () => {
  let base: string;
  let storage: LocalStorage;
  let controller: LocalUploadController;

  beforeEach(async () => {
    base = await mkdtemp(join(tmpdir(), 'cva-storage-'));
    storage = new LocalStorage({ dir: join(base, 'storage'), publicApiUrl: 'http://api.test', signingSecret: 's' });
    controller = new LocalUploadController(storage);
    await storage.write(KEY, Buffer.from('foto'));
  });
  afterEach(async () => {
    vi.useRealTimers();
    await rm(base, { recursive: true, force: true });
  });

  async function signedParams(ttl = 900) {
    const url = new URL(await storage.signedReadUrl(KEY, ttl));
    expect(url.pathname).toBe('/storage/local/read');
    return Object.fromEntries(url.searchParams) as { key: string; exp: string; sig: string };
  }

  it('quedan fuera de la carpeta que se sirve por HTTP y no tienen URL pública', async () => {
    const publicOnly = new LocalStorage({ dir: join(base, 'storage', 'private'), publicApiUrl: '', signingSecret: 's' });
    expect(await publicOnly.stat('gallery/a.webp')).toBeNull();
    expect(storage.privateRoot.startsWith(join(storage.root, '/'))).toBe(false);
    expect(await storage.list('private/gallery/')).toEqual([KEY]);
    expect(() => storage.publicUrl(KEY)).toThrow();
  });

  it('copia entre privado y público y borra en el lugar correcto', async () => {
    await storage.copy(KEY, 'gallery/a.webp');
    await storage.remove(KEY);
    expect(await storage.stat(KEY)).toBeNull();
    expect(await storage.stat('gallery/a.webp')).toEqual({ size: 4 });
  });

  // Account deletion and moderation delete files without checking whether they exist.
  it('borrar una clave que no está no falla, ni pública ni privada', async () => {
    await expect(storage.remove('gallery/nada.webp')).resolves.toBeUndefined();
    await expect(storage.remove('private/gallery/nada.webp')).resolves.toBeUndefined();
  });

  it('con un enlace válido entrega el archivo', async () => {
    const { key, exp, sig } = await signedParams();
    const file = await controller.read(key, exp, sig);
    expect(file.getHeaders().type).toBe('image/webp');
  });

  it('rechaza un enlace vencido', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { key, exp, sig } = await signedParams(60);
    vi.setSystemTime(Date.now() + 61_000);
    await expect(controller.read(key, exp, sig)).rejects.toThrow(ForbiddenException);
  });

  it('rechaza un enlace tocado: otra clave, otro vencimiento u otra firma', async () => {
    const { key, exp, sig } = await signedParams();
    await storage.write('private/gallery/b.webp', Buffer.from('otra'));
    const tampered: [string, string, string][] = [
      ['private/gallery/b.webp', exp, sig],
      [key, String(Number(exp) + 1000), sig],
      [key, exp, sig.replace(/.$/, (c) => (c === '0' ? '1' : '0'))],
      [key, exp, ''],
      [key, exp, [sig, sig] as unknown as string],
    ];
    for (const args of tampered) {
      await expect(controller.read(...args)).rejects.toThrow(ForbiddenException);
    }
  });

  it('una firma de subida no sirve para leer', async () => {
    const ticket = await storage.createUploadUrl(KEY, 'image/webp');
    const params = new URL(ticket.uploadUrl).searchParams;
    const [exp, sig] = [String(params.get('exp')), String(params.get('sig'))];
    await expect(controller.read(KEY, exp, sig)).rejects.toThrow(ForbiddenException);
  });

  it('si el archivo ya no está, responde 404', async () => {
    const { key, exp, sig } = await signedParams();
    await storage.remove(KEY);
    await expect(controller.read(key, exp, sig)).rejects.toThrow(NotFoundException);
  });
});

describe('R2Storage: dos buckets', () => {
  const options = {
    accountId: 'cuenta',
    accessKeyId: 'id',
    secretAccessKey: 'clave',
    bucket: 'publico',
    publicUrl: 'https://archivos.test',
  };

  function setup(privateBucket: string | undefined = 'privado') {
    const storage = new R2Storage({ ...options, privateBucket });
    const send = vi.fn().mockResolvedValue({});
    Object.assign(storage, { client: Object.assign((storage as unknown as { client: object }).client, { send }) });
    const inputs = () => send.mock.calls.map(([command]) => command.input);
    return { storage, send, inputs };
  }

  it('escribe y borra cada clave en su bucket', async () => {
    const { storage, inputs } = setup();
    await storage.write(KEY, Buffer.from('x'), 'image/webp');
    await storage.remove('gallery/a.webp');
    expect(inputs()).toMatchObject([
      { Bucket: 'privado', Key: KEY, CacheControl: 'private, no-store' },
      { Bucket: 'publico', Key: 'gallery/a.webp' },
    ]);
  });

  it('al publicar copia entre buckets y la copia sí se puede cachear', async () => {
    const { storage, inputs } = setup();
    await storage.copy(KEY, 'gallery/a.webp', 'image/webp');
    expect(inputs()[0]).toMatchObject({
      Bucket: 'publico',
      Key: 'gallery/a.webp',
      CopySource: `privado/${KEY}`,
      MetadataDirective: 'REPLACE',
      CacheControl: 'public, max-age=31536000, immutable',
    });
  });

  it('el enlace firmado apunta al bucket privado y vence', async () => {
    const { storage } = setup();
    const url = new URL(await storage.signedReadUrl(KEY, 900));
    expect(`${url.host}${url.pathname}`).toContain('privado');
    expect(url.searchParams.get('X-Amz-Expires')).toBe('900');
    expect(url.searchParams.get('X-Amz-Signature')).toBeTruthy();
  });

  it('sin bucket privado falla en vez de usar el público', async () => {
    const { storage, send } = setup('');
    await expect(storage.write(KEY, Buffer.from('x'), 'image/webp')).rejects.toThrow(/bucket privado/);
    expect(send).not.toHaveBeenCalled();
    expect(() => storage.publicUrl(KEY)).toThrow();
  });
});
