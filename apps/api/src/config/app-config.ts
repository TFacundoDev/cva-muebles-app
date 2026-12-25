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
  // Public URL of this API (used to build file links in local storage mode).
  PUBLIC_API_URL: z.string().default('http://localhost:3001'),

  DATABASE_URL: z.string().min(1, 'Falta DATABASE_URL'),
  DATABASE_SSL: flag,

  // Web origins allowed to call the API. Required in production.
  CORS_ORIGINS: list,
  // Web deployments notified to revalidate pages (supports multiple, e.g. Vercel and Netlify).
  WEB_URLS: list,
  REVALIDATE_SECRET: z.string().default(''),

  // Auth mode: "supabase" in production, "dev" only for local work without Supabase.
  AUTH_MODE: z.enum(['supabase', 'dev']).default('supabase'),
  SUPABASE_URL: z.string().default(''),
  SUPABASE_JWT_SECRET: z.string().default(''),
  OWNER_EMAILS: list.transform((v) => v.map((e) => e.toLowerCase())),

  // File storage: "r2" in production, "local" writes to disk for development.
  STORAGE_DRIVER: z.enum(['r2', 'local']).default('local'),
  STORAGE_LOCAL_DIR: z.string().default('./storage'),
  UPLOAD_SIGNING_SECRET: z.string().default('dev-secret-cambiar'),
  R2_ACCOUNT_ID: z.string().default(''),
  R2_ACCESS_KEY_ID: z.string().default(''),
  R2_SECRET_ACCESS_KEY: z.string().default(''),
  R2_BUCKET: z.string().default(''),
  R2_PUBLIC_URL: z.string().default(''),
  // Private bucket for backups and unapproved client photos. Required with R2.
  R2_BACKUP_BUCKET: z.string().default(''),

  // Scheduled jobs (DB keep-alive ping and backup). Run only on the primary server.
  RUN_JOBS: flag,

  // AI 3D model generation.
  AI_PROVIDER: z.enum(['none', 'meshy']).default('none'),
  MESHY_API_KEY: z.string().default(''),
});

/** Validated API environment configuration inferred from the Zod schema. */
export type Env = z.infer<typeof envSchema>;

// Example secret from .env.example and docker-compose.yml (publicly committed in the repo).
const LOCAL_REVALIDATE_SECRET = 'secreto-local';

/**
 * Loads `.env` if present and validates `process.env`.
 *
 * @returns Validated environment configuration.
 * @throws `Error` when environment variables are missing or invalid.
 */
export function loadEnv(): Env {
  if (existsSync('.env')) process.loadEnvFile('.env');
  return parseEnv(process.env);
}

/**
 * Validates environment variables from a plain object without reading disk or `process.env`.
 *
 * @param source - Key-value map of raw environment variables.
 * @returns Validated environment configuration.
 * @throws `Error` when schema parsing fails or cross-field constraints are violated.
 */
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

/** Settings that are convenient to leave empty in development, but cause security holes or silent failures in production. */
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
  // Only enforced for Supabase, which always supports SSL over the public internet.
  // A database on the server's private network may legitimately omit SSL.
  if (!env.DATABASE_SSL && isSupabaseDatabase(env.DATABASE_URL)) {
    problems.push('La base de Supabase necesita DATABASE_SSL=true: si no, los datos pueden viajar sin cifrar');
  }
  return problems;
}

/** Checks only the host. Avoids new URL() because unescaped special characters in passwords would fail. */
function isSupabaseDatabase(url: string): boolean {
  const host = url.slice(url.lastIndexOf('@') + 1).split(/[:/?]/)[0];
  return /\.supabase\.(co|com)$/i.test(host);
}

/**
 * Resolves allowed CORS origins for the API.
 *
 * @remarks
 * Development accepts any origin when `CORS_ORIGINS` is empty; production never does.
 *
 * @param env - Environment subset containing `NODE_ENV` and `CORS_ORIGINS`.
 * @returns An allowlist of origin URLs, or `true` to allow all origins in non-production.
 */
export function corsOrigins(env: Pick<Env, 'NODE_ENV' | 'CORS_ORIGINS'>): string[] | true {
  if (env.CORS_ORIGINS.length || env.NODE_ENV === 'production') return env.CORS_ORIGINS;
  return true;
}

/** Injectable configuration provider exposing validated environment settings. */
@Injectable()
export class AppConfig {
  readonly env: Env = loadEnv();

  /** Whether the API is running with `NODE_ENV=production`. */
  get isProduction(): boolean {
    return this.env.NODE_ENV === 'production';
  }
}

@Global()
@Module({ providers: [AppConfig], exports: [AppConfig] })
export class ConfigModule {}
