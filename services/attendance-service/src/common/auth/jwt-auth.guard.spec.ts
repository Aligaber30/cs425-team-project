import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard, type AuthedRequest } from './jwt-auth.guard.js';

const SECRET = 'unit-test-secret';
const signer = new JwtService({ secret: SECRET });
const admin = { sub: 'u1', role: 'admin' as const, name: 'Admin' };

function contextFor(authorization?: string) {
  const req = { headers: authorization ? { authorization } : {} } as AuthedRequest;
  const context = {
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
  return { context, req };
}

describe('JwtAuthGuard', () => {
  const guard = new JwtAuthGuard(new JwtService({ secret: SECRET }));

  it('lets a valid token in and saves { sub, role, name } on request.user', async () => {
    const { context, req } = contextFor(`Bearer ${signer.sign(admin)}`);
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(req.user).toMatchObject(admin);
  });

  it('answers 401 "Please log in first" without a token', async () => {
    const { context } = contextFor();
    await expect(guard.canActivate(context)).rejects.toThrow(
      new UnauthorizedException('Please log in first'),
    );
  });

  it('answers 401 when the header is not "Bearer <token>"', async () => {
    const { context } = contextFor(`Basic ${signer.sign(admin)}`);
    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('answers 401 for a token signed with another secret', async () => {
    const forged = new JwtService({ secret: 'wrong-secret' }).sign(admin);
    const { context } = contextFor(`Bearer ${forged}`);
    await expect(guard.canActivate(context)).rejects.toThrow(
      new UnauthorizedException('Your login has expired, please log in again'),
    );
  });

  it('answers 401 for an expired token', async () => {
    const expired = signer.sign({ ...admin, exp: Math.floor(Date.now() / 1000) - 60 });
    const { context } = contextFor(`Bearer ${expired}`);
    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('answers 401 for a garbage token', async () => {
    const { context } = contextFor('Bearer not-a-jwt');
    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });
});
