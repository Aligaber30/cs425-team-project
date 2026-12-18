// Adapted from services/_shared-auth/roles.guard.ts (Shahd).
// Only change: relative imports end in .js (ES modules), same as jwt-auth.guard.ts.
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthedRequest } from './jwt-auth.guard.js';
import { ROLES_KEY, type Role } from './roles.decorator.js';

// Runs after JwtAuthGuard. Lets the request in only if the user's role is listed in @Roles(...).
// A route with no @Roles(...) is open to every logged-in user.
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const allowed = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!allowed?.length) return true;
    const user = context.switchToHttp().getRequest<AuthedRequest>().user;
    if (!user || !allowed.includes(user.role)) {
      throw new ForbiddenException('You do not have access to this');
    }
    return true;
  }
}
