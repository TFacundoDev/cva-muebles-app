import type { MeDto } from '@cva/shared';
import { type ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { AuthGuard, OwnerGuard } from '../auth.guard.js';

const customer: MeDto = { id: 'u-2', email: 'c@test', displayName: 'Cliente', avatarUrl: null, role: 'customer' };
const owner: MeDto = { ...customer, id: 'u-1', email: 'd@test', displayName: 'Dueño', role: 'owner' };

function contextFor(request: { headers?: { authorization?: string }; user?: MeDto }) {
  return { switchToHttp: () => ({ getRequest: () => request }) } as unknown as ExecutionContext;
}

function setup() {
  const identity = { id: 'u-2', email: 'c@test', name: 'Cliente' };
  const verifier = { verify: vi.fn(async (_token: string) => identity) };
  const users = { ensureProfile: vi.fn(async (_identity: unknown) => customer) };
  return { guard: new AuthGuard(verifier, users as never), verifier, users, identity };
}

// Rejections from the token verifier are covered in auth.spec.ts.
describe('AuthGuard: cabecera y perfil', () => {
  it.each([
    ['falta la cabecera', undefined],
    ['la cabecera no es Bearer', 'Basic abc123'],
    ['el token está vacío', 'Bearer    '],
  ])('pide iniciar sesión sin verificar nada si %s', async (_, authorization) => {
    const { guard, verifier } = setup();

    const result = guard.canActivate(contextFor({ headers: { authorization } }));

    await expect(result).rejects.toThrow(UnauthorizedException);
    await expect(result).rejects.toThrow('Tenés que iniciar sesión');
    expect(verifier.verify).not.toHaveBeenCalled();
  });

  it('deja pasar y adjunta el perfil del usuario al pedido', async () => {
    const { guard, verifier, users, identity } = setup();
    const request: { headers: { authorization: string }; user?: MeDto } = {
      headers: { authorization: 'Bearer abc.def ' },
    };

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);

    expect(verifier.verify).toHaveBeenCalledWith('abc.def');
    expect(users.ensureProfile).toHaveBeenCalledWith(identity);
    expect(request.user).toEqual(customer);
  });
});

describe('OwnerGuard', () => {
  it('deja pasar al dueño', () => {
    expect(new OwnerGuard().canActivate(contextFor({ user: owner }))).toBe(true);
  });

  it.each([
    ['un cliente', customer],
    ['un pedido sin usuario', undefined],
  ])('rechaza a %s', (_, user) => {
    const activate = () => new OwnerGuard().canActivate(contextFor({ user }));

    expect(activate).toThrow(ForbiddenException);
    expect(activate).toThrow('Esta sección es solo para el dueño del negocio');
  });
});
