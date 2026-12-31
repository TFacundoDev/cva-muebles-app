import type { StoreSettings, StoreSettingsDto } from '@cva/shared';
import sharp from 'sharp';
import { call, fileStatus, jpegImage, newCustomer, OWNER, uniqueId, uploadFile } from '../support/client.js';

async function publicSettings(): Promise<StoreSettingsDto> {
  return (await call<StoreSettingsDto>('GET', '/settings/public')).data;
}

function patch<T = StoreSettingsDto>(body: unknown) {
  return call<T>('PATCH', '/admin/settings', { token: OWNER, body });
}

async function setLogo(file: Buffer, contentType: string): Promise<StoreSettingsDto> {
  const key = await uploadFile('/admin/settings/logo/upload-url', OWNER, file, contentType);
  const response = await call<StoreSettingsDto>('POST', '/admin/settings/logo', { token: OWNER, body: { key } });
  expect(response.status).toBe(200);
  return response.data;
}

async function logoUrlOf(settings: StoreSettingsDto): Promise<string> {
  if (!settings.logoUrl) throw new Error('The store has no logo');
  return settings.logoUrl;
}

describe('Datos de la tienda', () => {
  let original: StoreSettings;

  beforeAll(async () => {
    const { logoUrl: _logoUrl, ...settings } = await publicSettings();
    original = settings;
  });

  afterAll(async () => {
    await patch(original);
    await call<unknown>('DELETE', '/admin/settings/logo', { token: OWNER });
  });

  it('guarda los cambios, los publica y conserva el resto', async () => {
    const marker = uniqueId();
    const before = await publicSettings();
    const changes = {
      storeName: `Tienda ${marker}`,
      address: '  Calle Falsa 123  ',
      whatsappNumber: '5493794000000',
      mapLink: `https://maps.example.com/${marker}`,
    };

    const saved = await patch(changes);
    const published = await publicSettings();

    expect(saved.status).toBe(200);
    expect(published).toEqual(saved.data);
    expect(published).toEqual({ ...before, ...changes, address: 'Calle Falsa 123' });
  });

  it('permite vaciar un dato opcional', async () => {
    await patch({ mapLink: 'https://maps.example.com/a' });

    const cleared = await patch({ mapLink: '' });

    expect(cleared.status).toBe(200);
    expect((await publicSettings()).mapLink).toBe('');
  });

  it.each([
    ['whatsappNumber', '+54 379 4000000'],
    ['whatsappNumber', '1'.repeat(16)],
    ['mapLink', 'no-es-una-direccion'],
    ['mapEmbedUrl', 'tampoco'],
    ['storeName', 'a'.repeat(61)],
    ['aboutText', 'a'.repeat(1501)],
    ['hours', 42],
  ])('rechaza un valor inválido en %s (%s) sin guardar nada', async (field, value) => {
    const before = await publicSettings();

    const rejected = await call('PATCH', '/admin/settings', {
      token: OWNER,
      body: { tagline: `No se guarda ${uniqueId()}`, [field]: value },
    });

    expect(rejected.status).toBe(400);
    expect(rejected.data.details?.[0]).toMatch(new RegExp(`^${field}: `));
    expect(await publicSettings()).toEqual(before);
  });

  it('no deja cambiar el logo mandando su ruta en los datos', async () => {
    const before = await publicSettings();

    const response = await patch({ logoPath: 'store/inventado.webp', logoUrl: 'https://example.com/x.png' });

    expect(response.status).toBe(200);
    expect((await publicSettings()).logoUrl).toEqual(before.logoUrl);
  });

  it('sube un logo, lo publica como WebP sin deformarlo', async () => {
    const png = await sharp({ create: { width: 1000, height: 250, channels: 4, background: '#00000000' } })
      .png()
      .toBuffer();

    const saved = await setLogo(png, 'image/png');
    const url = await logoUrlOf(await publicSettings());
    const file = Buffer.from(await (await fetch(url)).arrayBuffer());

    expect(url).toBe(saved.logoUrl);
    expect(await sharp(file).metadata()).toMatchObject({ format: 'webp', width: 512, height: 128, hasAlpha: true });
  });

  it('al reemplazar el logo deja de servir el anterior', async () => {
    const first = await logoUrlOf(await setLogo(await jpegImage(), 'image/jpeg'));

    const second = await logoUrlOf(await setLogo(await jpegImage(64, 64), 'image/jpeg'));

    expect(second).not.toBe(first);
    expect(await fileStatus(first)).toBe(404);
    expect(await fileStatus(second)).toBe(200);
  });

  it('al quitar el logo vuelve a la marca por defecto y borra el archivo', async () => {
    const url = await logoUrlOf(await setLogo(await jpegImage(), 'image/jpeg'));

    const removed = await call<StoreSettingsDto>('DELETE', '/admin/settings/logo', { token: OWNER });

    expect(removed.status).toBe(200);
    expect(removed.data.logoUrl).toBeNull();
    expect((await publicSettings()).logoUrl).toBeNull();
    expect(await fileStatus(url)).toBe(404);
  });

  it('rechaza un archivo que no es una imagen y conserva el logo actual', async () => {
    const current = await logoUrlOf(await setLogo(await jpegImage(), 'image/jpeg'));
    const key = await uploadFile('/admin/settings/logo/upload-url', OWNER, Buffer.from('nada'), 'image/png');

    const rejected = await call('POST', '/admin/settings/logo', { token: OWNER, body: { key } });

    expect(rejected.status).toBe(400);
    expect((await publicSettings()).logoUrl).toBe(current);
    expect(await fileStatus(current)).toBe(200);
  });

  it('no acepta como logo un archivo subido por otra persona', async () => {
    const { token } = newCustomer();
    const key = await uploadFile('/me/avatar/upload-url', token, await jpegImage(), 'image/jpeg');

    const rejected = await call('POST', '/admin/settings/logo', { token: OWNER, body: { key } });

    expect(rejected.status).toBe(403);
  });

  it('rechaza un formato de logo no admitido', async () => {
    const rejected = await call('POST', '/admin/settings/logo/upload-url', {
      token: OWNER,
      body: { contentType: 'image/svg+xml', sizeBytes: 100 },
    });

    expect(rejected.status).toBe(400);
  });
});
