import { corsOrigins, parseEnv } from '../app-config.js';

const development = { DATABASE_URL: 'postgresql://postgres@localhost:5433/cva', AUTH_MODE: 'dev' };

const production = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://postgres.abc:clave@aws-0-sa-east-1.pooler.supabase.com:6543/postgres',
  DATABASE_SSL: 'true',
  SUPABASE_URL: 'https://abc.supabase.co',
  CORS_ORIGINS: 'https://tienda.com.ar, https://respaldo.netlify.app',
  WEB_URLS: 'https://tienda.com.ar',
  REVALIDATE_SECRET: 'un-texto-largo-al-azar',
  OWNER_EMAILS: 'Papa@CVA.com',
  UPLOAD_SIGNING_SECRET: 'otro-texto-largo',
};

describe('parseEnv en producción', () => {
  it('acepta una configuración completa', () => {
    const env = parseEnv(production);
    expect(env.CORS_ORIGINS).toEqual(['https://tienda.com.ar', 'https://respaldo.netlify.app']);
    expect(env.OWNER_EMAILS).toEqual(['papa@cva.com']);
  });

  it.each([
    ['CORS_ORIGINS vacío', { CORS_ORIGINS: '' }, /Falta CORS_ORIGINS/],
    ['CORS_ORIGINS sin definir', { CORS_ORIGINS: undefined }, /Falta CORS_ORIGINS/],
    ['CORS_ORIGINS con solo comas', { CORS_ORIGINS: ' , ' }, /Falta CORS_ORIGINS/],
    ['OWNER_EMAILS vacío', { OWNER_EMAILS: '' }, /Falta OWNER_EMAILS/],
    ['REVALIDATE_SECRET vacío', { REVALIDATE_SECRET: '' }, /Falta REVALIDATE_SECRET/],
    ['REVALIDATE_SECRET vacío y sin WEB_URLS', { REVALIDATE_SECRET: '', WEB_URLS: '' }, /Falta REVALIDATE_SECRET/],
    ['REVALIDATE_SECRET de ejemplo', { REVALIDATE_SECRET: 'secreto-local' }, /Cambiá REVALIDATE_SECRET/],
    ['Supabase sin SSL', { DATABASE_SSL: 'false' }, /DATABASE_SSL=true/],
    [
      'Supabase sin SSL y contraseña con símbolos',
      { DATABASE_SSL: undefined, DATABASE_URL: 'postgresql://postgres:a@b/c#d@db.abc.supabase.co:5432/postgres' },
      /DATABASE_SSL=true/,
    ],
    ['login de desarrollo', { AUTH_MODE: 'dev' }, /AUTH_MODE=dev/],
  ])('no arranca con %s', (_, change, message) => {
    const run = () => parseEnv({ ...production, ...change });
    expect(run).toThrow(/^Configuración incompleta:\n- /);
    expect(run).toThrow(message);
  });

  it('junta todos los problemas en un solo mensaje', () => {
    const run = () => parseEnv({ ...production, CORS_ORIGINS: '', OWNER_EMAILS: '', REVALIDATE_SECRET: '' });
    expect(run).toThrow(/CORS_ORIGINS[\s\S]*OWNER_EMAILS[\s\S]*REVALIDATE_SECRET/);
  });

  it('no exige SSL si la base está en una red privada', () => {
    const url = 'postgresql://postgres:clave@db.internal:5432/cva';
    expect(parseEnv({ ...production, DATABASE_SSL: 'false', DATABASE_URL: url }).DATABASE_SSL).toBe(false);
  });
});

describe('parseEnv en desarrollo', () => {
  it('sigue arrancando sin CORS, dueños ni secreto', () => {
    expect(parseEnv(development)).toMatchObject({
      NODE_ENV: 'development',
      CORS_ORIGINS: [],
      OWNER_EMAILS: [],
      REVALIDATE_SECRET: '',
    });
  });

  it('acepta los valores de ejemplo', () => {
    expect(() =>
      parseEnv({ ...development, WEB_URLS: 'http://localhost:3000', REVALIDATE_SECRET: 'secreto-local' }),
    ).not.toThrow();
  });
});

describe('parseEnv con R2', () => {
  const r2 = {
    ...development,
    STORAGE_DRIVER: 'r2',
    R2_ACCOUNT_ID: 'cuenta',
    R2_ACCESS_KEY_ID: 'id',
    R2_SECRET_ACCESS_KEY: 'clave',
    R2_BUCKET: 'publico',
    R2_PUBLIC_URL: 'https://archivos.tienda.com.ar',
    R2_BACKUP_BUCKET: 'privado',
  };

  it('acepta un bucket público y otro privado', () => {
    expect(() => parseEnv(r2)).not.toThrow();
  });

  it('exige el bucket privado', () => {
    expect(() => parseEnv({ ...r2, R2_BACKUP_BUCKET: '' })).toThrow(/necesita R2_BACKUP_BUCKET/);
  });

  it('no deja usar el bucket público como privado', () => {
    expect(() => parseEnv({ ...r2, R2_BACKUP_BUCKET: 'publico' })).toThrow(/otro bucket/);
  });
});

describe('corsOrigins', () => {
  it('acepta cualquier origen solo fuera de producción', () => {
    expect(corsOrigins({ NODE_ENV: 'development', CORS_ORIGINS: [] })).toBe(true);
    expect(corsOrigins({ NODE_ENV: 'production', CORS_ORIGINS: [] })).toEqual([]);
  });

  it('con lista, usa la lista en todos los entornos', () => {
    const list = ['https://tienda.com.ar'];
    expect(corsOrigins({ NODE_ENV: 'development', CORS_ORIGINS: list })).toEqual(list);
    expect(corsOrigins({ NODE_ENV: 'production', CORS_ORIGINS: list })).toEqual(list);
  });
});
