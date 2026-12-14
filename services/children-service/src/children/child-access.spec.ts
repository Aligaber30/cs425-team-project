import { ForbiddenException } from '@nestjs/common';
import type { AuthUser } from '../common/auth/jwt-auth.guard.js';
import { assertCanReadChild, assertCanReadParent } from './child-access.js';

const parent: AuthUser = { sub: 'parent-1', role: 'parent', name: 'Parent' };
const teacher: AuthUser = { sub: 'teacher-1', role: 'teacher', name: 'Teacher' };
const admin: AuthUser = { sub: 'admin-1', role: 'admin', name: 'Admin' };

describe('child access rules', () => {
  it('a parent can read their own child', () => {
    expect(() => assertCanReadChild(parent, { parentId: 'parent-1' })).not.toThrow();
  });

  it("a parent cannot read another parent's child", () => {
    expect(() => assertCanReadChild(parent, { parentId: 'parent-2' })).toThrow(
      new ForbiddenException('You can only see your own children'),
    );
  });

  it('a parent can list only their own parentId', () => {
    expect(() => assertCanReadParent(parent, 'parent-1')).not.toThrow();
    expect(() => assertCanReadParent(parent, 'parent-2')).toThrow(ForbiddenException);
  });

  it.each([teacher, admin])('a $role can read any child', (user) => {
    expect(() => assertCanReadChild(user, { parentId: 'parent-2' })).not.toThrow();
    expect(() => assertCanReadParent(user, 'parent-2')).not.toThrow();
  });
});
