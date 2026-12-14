import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { Role } from './role.decorator.js';
import { ROLES_KEY } from './roles.decorator.js';
import { RolesGuard } from './roles.guard.js';

class Example {
  @Role('admin', 'teacher')
  staffOnly() {}
}

describe('@Role decorator', () => {
  const handler = Object.getOwnPropertyDescriptor(Example.prototype, 'staffOnly')!.value as () => void;

  it('adds the login guard and the roles guard, in that order', () => {
    expect(Reflect.getMetadata('__guards__', handler)).toEqual([JwtAuthGuard, RolesGuard]);
  });

  it('stores the allowed roles where RolesGuard reads them', () => {
    expect(new Reflector().get(ROLES_KEY, handler)).toEqual(['admin', 'teacher']);
  });
});
