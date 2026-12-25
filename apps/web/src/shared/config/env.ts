const clean = (value: string | undefined, fallback: string) => (value || fallback).replace(/\/$/, '');

/** API URL as seen from the browser. */
export const PUBLIC_API_URL = clean(process.env.NEXT_PUBLIC_API_URL, 'http://localhost:3001');

/** API URL as seen from the Next.js server (defaults to the public URL). */
export const SERVER_API_URL = clean(process.env.API_URL, PUBLIC_API_URL);

/** Public store domain: used in WhatsApp links and when sharing. */
export const SITE_URL = clean(process.env.NEXT_PUBLIC_SITE_URL, 'http://localhost:3000');

/** "dev" allows signing in without Supabase during local development. */
export const AUTH_MODE: 'supabase' | 'dev' =
  process.env.NEXT_PUBLIC_AUTH_MODE === 'dev' ? 'dev' : 'supabase';

/** Supabase project URL used for browser OAuth sign-in. */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';

/** Public Supabase anonymous key used to initialize the browser auth client. */
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
