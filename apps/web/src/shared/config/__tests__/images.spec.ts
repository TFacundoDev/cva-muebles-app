import { describe, expect, it } from 'vitest';
import { buildImagesConfig } from '../images';

const PROD = {
  NODE_ENV: 'production',
  NEXT_PUBLIC_AUTH_MODE: 'supabase',
  NEXT_PUBLIC_API_URL: 'https://api.tienda.com.ar',
  NEXT_PUBLIC_FILES_URL: 'https://archivos.tienda.com.ar/',
};
const hosts = (config: ReturnType<typeof buildImagesConfig>) => config.remotePatterns?.map((p) => p.hostname);

describe('buildImagesConfig', () => {
  it('in production allows only our files, over https, and no private IPs', () => {
    const config = buildImagesConfig(PROD);

    expect(config.dangerouslyAllowLocalIP).toBe(false);
    expect(config.unoptimized).toBe(false);
    expect(config.remotePatterns).toEqual([
      { protocol: 'https', hostname: 'api.tienda.com.ar', port: '', pathname: '/files/**', search: '' },
      { protocol: 'https', hostname: 'archivos.tienda.com.ar', port: '', pathname: '/**', search: '' },
    ]);
  });

  it.each([
    ['supabase login', { NEXT_PUBLIC_AUTH_MODE: 'supabase' }],
    ['public API', { NEXT_PUBLIC_API_URL: 'https://api.tienda.com.ar' }],
  ])('fails with a clear message when the files URL is missing (%s)', (_name, env) => {
    expect(() => buildImagesConfig({ NODE_ENV: 'production', ...env })).toThrow(/Falta NEXT_PUBLIC_FILES_URL/);
    // `next dev` does not optimize images, so it is not required there.
    expect(() => buildImagesConfig({ NODE_ENV: 'development', ...env })).not.toThrow();
  });

  it.each([
    ['no env at all', {}],
    ['.env.example', { NEXT_PUBLIC_AUTH_MODE: 'dev', NEXT_PUBLIC_API_URL: 'http://localhost:3001' }],
    ['phone on the same network', { NEXT_PUBLIC_API_URL: 'http://192.168.0.10:3001' }],
  ])('works locally without a files URL (%s)', (_name, env) => {
    const config = buildImagesConfig({ NODE_ENV: 'production', ...env });

    expect(config.dangerouslyAllowLocalIP).toBe(true);
    expect(hosts(config)).toEqual(expect.arrayContaining(['localhost', '127.0.0.1', 'api']));
    expect(hosts(config)).not.toContain('**');
  });

  it('skips the optimizer in docker-compose, where the web container cannot reach the public localhost URL', () => {
    const env = { NODE_ENV: 'production', NEXT_PUBLIC_API_URL: 'http://localhost:3001' };

    expect(buildImagesConfig({ ...env, API_URL: 'http://api:3001' }).unoptimized).toBe(true);
    expect(buildImagesConfig({ ...env, API_URL: 'http://localhost:3001' }).unoptimized).toBe(false);
    expect(buildImagesConfig({ ...env, API_URL: '' }).unoptimized).toBe(false);
  });

  it('does not treat a public domain that looks like a private IP as local', () => {
    const env = { ...PROD, NEXT_PUBLIC_API_URL: 'https://10.0.0.1.tienda.com.ar' };

    expect(buildImagesConfig(env).dangerouslyAllowLocalIP).toBe(false);
  });

  it('rejects a files URL without protocol', () => {
    expect(() => buildImagesConfig({ ...PROD, NEXT_PUBLIC_FILES_URL: 'archivos.tienda.com.ar' })).toThrow(
      /NEXT_PUBLIC_FILES_URL tiene que ser una URL completa/,
    );
  });
});
