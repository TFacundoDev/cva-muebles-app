import { ForbiddenException } from '@nestjs/common';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { LocalStorage } from '../../infrastructure/storage/local.storage.js';
import { assertOwnUpload } from '../media/media.service.js';
import { UsersService } from '../users/users.service.js';
import { AuthGuard } from './auth.guard.js';
import { DevTokenVerifier } from './dev-token.verifier.js';
import { SupabaseTokenVerifier } from './supabase-token.verifier.js';
import { LoginMethodNotAllowedError } from './token-verifier.port.js';

const SUPABASE_URL = 'https://proyecto.supabase.co';
const SECRET = 'un-secreto-de-prueba-bien-largo-para-hs256';
const GOOGLE = { provider: 'google', providers: ['google'] };

interface TokenOptions {
  issuer?: string;
  audience?: string;
  expires?: string;
}

/** Arma un token como los de Supabase y lo firma de verdad con la clave que se le pase. */
function signToken(
  claims: Record<string, unknown>,
  key: CryptoKey | Uint8Array,
  header: { alg: string; kid?: string },
  { issuer = `${SUPABASE_URL}/auth/v1`, audience = 'authenticated', expires = '5m' }: TokenOptions = {},
): Promise<string> {
  return new SignJWT(claims)
    .setProtectedHeader(header)
    .setSubject('user-123')
    .setIssuer(issuer)
    .setAudience(audience)
    .setExpirationTime(expires)
    .sign(key);
}

const secretKey = (secret: string) => new TextEncoder().encode(secret);

// Las dos formas de firmar que tiene Supabase pasan exactamente las mismas pruebas.
describe.each(['secreto HS256', 'JWKS ES256'])('SupabaseTokenVerifier (%s)', (mode) => {
  let verifier: SupabaseTokenVerifier;
  let sign: (claims: Record<string, unknown>, options?: TokenOptions) => Promise<string>;
  let signWithOtherKey: (claims: Record<string, unknown>) => Promise<string>;

  beforeAll(async () => {
    if (mode === 'secreto HS256') {
      verifier = new SupabaseTokenVerifier(SUPABASE_URL, SECRET);
      sign = (claims, options) => signToken(claims, secretKey(SECRET), { alg: 'HS256' }, options);
      signWithOtherKey = (claims) =>
        signToken(claims, secretKey('otra-clave-distinta-que-no-es-la-del-proyecto'), { alg: 'HS256' });
      return;
    }
    const header = { alg: 'ES256', kid: 'clave-1' };
    const project = await generateKeyPair('ES256');
    const other = await generateKeyPair('ES256');
    const jwks = { keys: [{ ...(await exportJWK(project.publicKey)), ...header }] };
    // Solo se simula la descarga de las claves públicas; la verificación es la real.
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) =>
        String(url) === `${SUPABASE_URL}/auth/v1/.well-known/jwks.json`
          ? Response.json(jwks)
          : new Response(null, { status: 404 }),
      ),
    );
    verifier = new SupabaseTokenVerifier(SUPABASE_URL, '');
    sign = (claims, options) => signToken(claims, project.privateKey, header, options);
    signWithOtherKey = (claims) => signToken(claims, other.privateKey, header);
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it('acepta una cuenta de Google y saca email y nombre', async () => {
    const token = await sign({
      email: 'Facu@Example.com',
      app_metadata: GOOGLE,
      user_metadata: { full_name: 'Facu A.' },
    });
    await expect(verifier.verify(token)).resolves.toEqual({
      id: 'user-123',
      email: 'facu@example.com',
      name: 'Facu A.',
    });
  });

  it('acepta una cuenta creada con Google que después vinculó otro acceso', async () => {
    const token = await sign({
      email: 'x@example.com',
      app_metadata: { provider: 'google', providers: ['google', 'email'] },
    });
    await expect(verifier.verify(token)).resolves.toMatchObject({ email: 'x@example.com' });
  });

  it.each([
    ['es de email y contraseña', { app_metadata: { provider: 'email', providers: ['email'] } }],
    [
      'se registró con contraseña y después se le vinculó Google',
      { app_metadata: { provider: 'email', providers: ['email', 'google'] } },
    ],
    ['ya no tiene Google vinculado', { app_metadata: { provider: 'google', providers: ['email'] } }],
    ['no trae app_metadata', {}],
    ['trae app_metadata vacío', { app_metadata: {} }],
    [
      'dice ser de Google solo en user_metadata',
      { app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: GOOGLE },
    ],
    ['trae user_metadata falso y nada en app_metadata', { user_metadata: { ...GOOGLE, app_metadata: GOOGLE } }],
  ])('rechaza con motivo claro una cuenta que %s', async (_, claims) => {
    const result = verifier.verify(await sign({ email: 'dueno@cva.com', ...claims }));
    await expect(result).rejects.toThrow(LoginMethodNotAllowedError);
    await expect(result).rejects.toThrow(/Google/);
  });

  // El código de jose confirma que se rechaza por ese motivo y no por otro.
  it.each<[string, TokenOptions, string]>([
    ['de otro proyecto', { issuer: 'https://otro.supabase.co/auth/v1' }, 'ERR_JWT_CLAIM_VALIDATION_FAILED'],
    ['para otra audiencia', { audience: 'anon' }, 'ERR_JWT_CLAIM_VALIDATION_FAILED'],
    ['vencido', { expires: '-1m' }, 'ERR_JWT_EXPIRED'],
  ])('rechaza un token %s aunque sea de Google', async (_, options, code) => {
    const token = await sign({ email: 'x@example.com', app_metadata: GOOGLE }, options);
    await expect(verifier.verify(token)).rejects.toMatchObject({ code });
  });

  it('rechaza un token firmado con otra clave', async () => {
    const token = await signWithOtherKey({ email: 'x@example.com', app_metadata: GOOGLE });
    await expect(verifier.verify(token)).rejects.toMatchObject({ code: 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED' });
  });
});

describe('AuthGuard', () => {
  const context = {
    switchToHttp: () => ({ getRequest: () => ({ headers: { authorization: 'Bearer token' } }) }),
  } as never;

  it.each([
    ['403 con el motivo si la cuenta no es de Google', new LoginMethodNotAllowedError('Entrá con Google'), 403, 'Entrá con Google'],
    ['401 si el token no sirve', new Error('firma inválida'), 401, 'La sesión venció. Volvé a iniciar sesión'],
  ])('responde %s y no crea el perfil', async (_, failure, status, message) => {
    const ensureProfile = vi.fn();
    const verifier = { verify: vi.fn().mockRejectedValue(failure) };
    const guard = new AuthGuard(verifier, { ensureProfile } as never);
    await expect(guard.canActivate(context)).rejects.toMatchObject({ status, message });
    expect(ensureProfile).not.toHaveBeenCalled();
  });
});

describe('DevTokenVerifier', () => {
  it('da siempre el mismo id para el mismo email', async () => {
    const verifier = new DevTokenVerifier();
    const token = (email: string) => `dev.${Buffer.from(JSON.stringify({ email })).toString('base64url')}`;
    const a = await verifier.verify(token('Ana@Test.com'));
    const b = await verifier.verify(token('ana@test.com'));
    expect(a.id).toBe(b.id);
    await expect(verifier.verify('cualquier-cosa')).rejects.toThrow();
  });
});

describe('roles', () => {
  it('es dueño solo quien figura en OWNER_EMAILS', () => {
    const service = new UsersService(
      {} as never,
      { env: { OWNER_EMAILS: ['papa@cva.com'] } } as never,
      {} as never,
      {} as never,
      {} as never,
    );
    expect(service.roleFor('Papa@CVA.com')).toBe('owner');
    expect(service.roleFor('cliente@gmail.com')).toBe('customer');
  });
});

describe('subidas', () => {
  const user = { id: 'u-1', email: 'a@b.c', displayName: 'A', avatarUrl: null, role: 'customer' as const };

  it('nadie registra un archivo que subió otra persona', () => {
    expect(() => assertOwnUpload(user, 'uploads/u-1/foto.jpg')).not.toThrow();
    expect(() => assertOwnUpload(user, 'uploads/u-2/foto.jpg')).toThrow(ForbiddenException);
    expect(() => assertOwnUpload(user, 'uploads/u-1/../u-2/foto.jpg')).toThrow(ForbiddenException);
    expect(() => assertOwnUpload(user, 'products/x/foto.webp')).toThrow(ForbiddenException);
  });

  it('la URL firmada del modo local vence y no se puede alterar', () => {
    const storage = new LocalStorage({ dir: '/tmp/x', publicApiUrl: 'http://api', signingSecret: 's3cret' });
    const expires = Date.now() + 60_000;
    const signature = storage.sign('uploads/u-1/a.jpg', 'image/jpeg', expires);
    expect(storage.verify('uploads/u-1/a.jpg', 'image/jpeg', expires, signature)).toBe(true);
    expect(storage.verify('uploads/u-2/a.jpg', 'image/jpeg', expires, signature)).toBe(false);
    expect(storage.verify('uploads/u-1/a.jpg', 'image/jpeg', expires + 1, signature)).toBe(false);
    const old = Date.now() - 1;
    expect(storage.verify('uploads/u-1/a.jpg', 'image/jpeg', old, storage.sign('uploads/u-1/a.jpg', 'image/jpeg', old))).toBe(false);
  });
});
