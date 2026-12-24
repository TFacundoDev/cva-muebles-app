import { existsSync } from 'node:fs';
import { Global, Injectable, Module } from '@nestjs/common';
import { z } from 'zod';

const flag = z
  .enum(['true', 'false'])
  .default('false')
  .transform((v) => v === 'true');

const list = z
  .string()
  .default('')
  .transform((v) =>
    v
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().default(3001),
  // URL pública de esta API (se usa para armar links de archivos en modo local).
  PUBLIC_API_URL: z.string().default('http://localhost:3001'),

  DATABASE_URL: z.string().min(1, 'Falta DATABASE_URL'),
  DATABASE_SSL: flag,

  // Orígenes de la web que pueden llamar a la API. Obligatorio en producción.
  CORS_ORIGINS: list,
  // Webs a las que se les avisa que regeneren páginas (puede haber más de una: Vercel y Netlify).
  WEB_URLS: list,
  REVALIDATE_SECRET: z.string().default(''),

  // Login: "supabase" en producción, "dev" solo para trabajar en local sin Supabase.
  AUTH_MODE: z.enum(['supabase', 'dev']).default('supabase'),
  SUPABASE_URL: z.string().default(''),
  SUPABASE_JWT_SECRET: z.string().default(''),
  OWNER_EMAILS: list.transform((v) => v.map((e) => e.toLowerCase())),

  // Archivos: "r2" en producción, "local" guarda en disco para desarrollo.
  STORAGE_DRIVER: z.enum(['r2', 'local']).default('local'),
  STORAGE_LOCAL_DIR: z.string().default('./storage'),
  UPLOAD_SIGNING_SECRET: z.string().default('dev-secret-cambiar'),
  R2_ACCOUNT_ID: z.string().default(''),
  R2_ACCESS_KEY_ID: z.string().default(''),
  R2_SECRET_ACCESS_KEY: z.string().default(''),
  R2_BUCKET: z.string().default(''),
  R2_PUBLIC_URL: z.string().default(''),
  // Bucket privado: backups y fotos de clientes sin aprobar. Obligatorio con R2.
  R2_BACKUP_BUCKET: z.string().default(''),

  // Tareas programadas (ping a la base y backup). Solo en el servidor principal.
  RUN_JOBS: flag,

  // Generación de modelos con IA.
  AI_PROVIDER: z.enum(['none', 'meshy']).default('none'),
  MESHY_API_KEY: z.string().default(''),
});

export type Env = z.infer<typeof envSchema>;

// Valor de ejemplo de .env.example y docker-compose.yml: está publicado en el repo.
const LOCAL_REVALIDATE_SECRET = 'secreto-local';

/** Lee el .env (si hay) y valida las variables del proceso. */
export function loadEnv(): Env {
  if (existsSync('.env')) process.loadEnvFile('.env');
  return parseEnv(process.env);
}

/** Valida sin tocar el disco ni process.env, así se puede probar con cualquier combinación. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`Variables de entorno inválidas:\n${z.prettifyError(parsed.error)}`);
  }
  const env = parsed.data;
  const problems: string[] = [];

  if (env.AUTH_MODE === 'supabase' && !env.SUPABASE_URL) {
    problems.push('AUTH_MODE=supabase necesita SUPABASE_URL');
  }
  if (env.AUTH_MODE === 'dev' && env.NODE_ENV === 'production') {
    problems.push('AUTH_MODE=dev no se puede usar en producción: cualquiera podría entrar como dueño');
  }
  if (env.STORAGE_DRIVER === 'r2') {
    for (const key of ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET', 'R2_PUBLIC_URL'] as const) {
      if (!env[key]) problems.push(`STORAGE_DRIVER=r2 necesita ${key}`);
    }
    if (!env.R2_BACKUP_BUCKET) {
      problems.push('STORAGE_DRIVER=r2 necesita R2_BACKUP_BUCKET: ahí se guardan las fotos sin aprobar y los backups');
    } else if (env.R2_BACKUP_BUCKET === env.R2_BUCKET) {
      problems.push('R2_BACKUP_BUCKET tiene que ser otro bucket, sin acceso público: R2_BUCKET es público');
    }
  }
  if (env.STORAGE_DRIVER === 'local' && env.NODE_ENV === 'production' && env.UPLOAD_SIGNING_SECRET === 'dev-secret-cambiar') {
    problems.push('Cambiá UPLOAD_SIGNING_SECRET en producción');
  }
  if (env.AI_PROVIDER === 'meshy' && !env.MESHY_API_KEY) {
    problems.push('AI_PROVIDER=meshy necesita MESHY_API_KEY');
  }
  if (env.NODE_ENV === 'production') problems.push(...productionProblems(env));
  if (problems.length) {
    throw new Error(`Configuración incompleta:\n- ${problems.join('\n- ')}`);
  }
  return env;
}

/** Lo que en desarrollo es cómodo dejar vacío, pero en producción es un agujero o una falla silenciosa. */
function productionProblems(env: Env): string[] {
  const problems: string[] = [];
  if (!env.CORS_ORIGINS.length) {
    problems.push('Falta CORS_ORIGINS en producción: indicá los dominios de la web que pueden llamar a la API');
  }
  if (!env.OWNER_EMAILS.length) {
    problems.push('Falta OWNER_EMAILS en producción: sin eso nadie puede entrar al panel');
  }
  const secret = env.REVALIDATE_SECRET.trim();
  if (!secret) {
    problems.push('Falta REVALIDATE_SECRET en producción: sin eso la web no se entera de los cambios');
  } else if (secret === LOCAL_REVALIDATE_SECRET) {
    problems.push('Cambiá REVALIDATE_SECRET en producción: el valor de ejemplo es público');
  }
  // Solo se exige con Supabase, que siempre acepta SSL y se conecta por internet.
  // Una base en la red privada del servidor puede no tener SSL, y es válido.
  if (!env.DATABASE_SSL && isSupabaseDatabase(env.DATABASE_URL)) {
    problems.push('La base de Supabase necesita DATABASE_SSL=true: si no, los datos pueden viajar sin cifrar');
  }
  return problems;
}

/** Mira solo el host. No usa new URL() porque una contraseña con símbolos sin escapar lo haría fallar. */
function isSupabaseDatabase(url: string): boolean {
  const host = url.slice(url.lastIndexOf('@') + 1).split(/[:/?]/)[0];
  return /\.supabase\.(co|com)$/i.test(host);
}

/**
 * Orígenes que acepta el CORS. Sin lista, en desarrollo se acepta cualquiera;
 * en producción nunca, aunque la validación de arriba cambie algún día.
 */
export function corsOrigins(env: Pick<Env, 'NODE_ENV' | 'CORS_ORIGINS'>): string[] | true {
  if (env.CORS_ORIGINS.length || env.NODE_ENV === 'production') return env.CORS_ORIGINS;
  return true;
}

@Injectable()
export class AppConfig {
  readonly env: Env = loadEnv();

  get isProduction(): boolean {
    return this.env.NODE_ENV === 'production';
  }
}

@Global()
@Module({ providers: [AppConfig], exports: [AppConfig] })
export class ConfigModule {}
