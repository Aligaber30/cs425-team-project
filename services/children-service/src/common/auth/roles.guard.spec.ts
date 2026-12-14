import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthUser } from './jwt-auth.guard.js';
import type { Role } from './roles.decorator.js';
import { RolesGuard } from './roles.guard.js';

function setup(allowed: Role[] | undefined, user?: AuthUser) {
  const reflector = { getAllAndOverride: vi.fn().mockReturnValue(allowed) };
  const context = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
  return { guard: new RolesGuard(reflector as unknown as Reflector), context };
}

const as = (role: Role): AuthUser => ({ sub: `${role}-1`, role, name: role });

describe('RolesGuard', () => {
  it('lets any logged-in user in when the route has no @Roles', () => {
    const { guard, context } = setup(undefined, as('parent'));
    expect(guard.canActivate(context)).toBe(true);
  });

  it('lets a listed role in', () => {
    const { guard, context } = setup(['admin', 'teacher'], as('teacher'));
    expect(guard.canActivate(context)).toBe(true);
  });

  it('answers 403 for a role that is not listed', () => {
    const { guard, context } = setup(['admin'], as('teacher'));
    expect(() => guard.canActivate(context)).toThrow(
      new ForbiddenException('You do not have access to this'),
    );
  });

  it('answers 403 when there is no user on the request', () => {
    const { guard, context } = setup(['admin']);
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });
});
