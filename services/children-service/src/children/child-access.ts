import { ForbiddenException } from '@nestjs/common';
import type { AuthUser } from '../common/auth/jwt-auth.guard.js';

// The rule RolesGuard cannot express on its own: a parent may only see their own
// children, meaning the child's parentId equals the token's sub (the parent's user id).
// Admins and teachers are not limited by this check.
const OWN_CHILDREN_ONLY = 'You can only see your own children';

export function assertCanReadParent(user: AuthUser | undefined, parentId: string): void {
  if (user?.role === 'parent' && user.sub !== parentId) {
    throw new ForbiddenException(OWN_CHILDREN_ONLY);
  }
}

export function assertCanReadChild(
  user: AuthUser | undefined,
  child: { parentId: string },
): void {
  assertCanReadParent(user, child.parentId);
}
